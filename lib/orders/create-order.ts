import { getDb } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { generateOrderNumber } from "@/lib/order-number";
import { recomputeOrderFinanceLedger, resolveDefaultGstRate, extractInclusiveGst, round2 } from "@/lib/finance/ledger";
import { decrementStock, InsufficientStockError } from "@/lib/inventory";
import { generateInvoiceBufferForOrder } from "@/lib/invoice/generate";
import { sendOrderPlacedEmail, sendPaymentVerifiedEmail } from "@/lib/email/service";
import { sendMobileSms, formatOrderPlacedSms } from "@/lib/notifications/sms";
import { getStoreUser, syncUserToStore } from "@/lib/auth/session";
import { getMetalRates, type MetalRatesConfig } from "@/lib/jewellery/metal-rates";
import { computeJewelleryVariantPricing, type JewelleryPricingBreakdown } from "@/lib/jewellery/pricing";
import { resolveProductJewellerySegment } from "@/lib/jewellery/segments";

function buildOrderLineItemAndSnapshot(
  store: "garments" | "jewellery",
  product: any,
  variant: any,
  qty: number,
  metalRates: MetalRatesConfig | null
) {
  let effectiveUnitPrice = Number(variant.price);
  let effectiveUnitCost = Number(variant.costPrice || 0);
  let effectiveGstRate = resolveDefaultGstRate(
    store,
    effectiveUnitPrice,
    variant.gstRate !== null && variant.gstRate !== undefined ? Number(variant.gstRate) : null
  );
  let pricingSnapshot: JewelleryPricingBreakdown | null = null;

  if (store === "jewellery") {
    const segment = resolveProductJewellerySegment(product || {});
    const breakdown = computeJewelleryVariantPricing({
      segment,
      specifications: product?.specifications as Record<string, unknown> | null,
      variantPrice: effectiveUnitPrice,
      variantCompareAtPrice:
        variant.compareAtPrice !== null && variant.compareAtPrice !== undefined
          ? Number(variant.compareAtPrice)
          : null,
      variantDiscountPercent:
        variant.discountPercent !== null && variant.discountPercent !== undefined
          ? Number(variant.discountPercent)
          : null,
      variantCostPrice: effectiveUnitCost > 0 ? effectiveUnitCost : null,
      variantGstRate: variant.gstRate !== null && variant.gstRate !== undefined ? Number(variant.gstRate) : null,
      metalRates,
    });
    if (breakdown.isLiveRatePriced) {
      effectiveUnitPrice = breakdown.sellingPrice;
      if (breakdown.costPrice > 0) effectiveUnitCost = breakdown.costPrice;
    }
    effectiveGstRate = breakdown.gstRate;
    pricingSnapshot = breakdown;
  }

  const unitPrice = new Prisma.Decimal(round2(effectiveUnitPrice));
  const lineTotalNum = round2(effectiveUnitPrice * qty);
  const pkgUnitNum = Number(variant.packagingCost || 0);

  return {
    lineItem: {
      productId: variant.productId,
      variantId: variant.id,
      productNameSnapshot: product.name,
      colourSnapshot: variant.colour,
      sizeSnapshot: variant.size,
      skuSnapshot: variant.sku || variant.id,
      unitPrice,
      quantity: qty,
      total: new Prisma.Decimal(lineTotalNum),
      unitCostSnapshot: new Prisma.Decimal(round2(effectiveUnitCost)),
      costTotal: new Prisma.Decimal(round2(effectiveUnitCost * qty)),
      gstRateSnapshot: new Prisma.Decimal(effectiveGstRate),
      gstAmount: new Prisma.Decimal(extractInclusiveGst(lineTotalNum, effectiveGstRate)),
      packagingTotal: new Prisma.Decimal(round2(pkgUnitNum * qty)),
    },
    pricingSnapshot,
  };
}

export class CheckoutError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export const createOrderFromCart = (args: {
  userId: string;
  addressId: string;
  couponCode?: string;
  paymentMethod?: "MANUAL_UPI" | "COD" | "ONLINE_GATEWAY";
  customerNotes?: string;
}) => createOrder(args.userId, args.addressId, args);

/**
 * Multi-Store Order Processor:
 * Creates an order from the user's active cart in Garments or Jewellery database.
 * Supports coupons, payment methods (MANUAL_UPI, COD, ONLINE_GATEWAY),
 * decrements stock atomically in that store's DB, and sends notifications.
 */
export async function createOrder(
  userId: string,
  addressId: string,
  options?: {
    couponCode?: string;
    paymentMethod?: "MANUAL_UPI" | "COD" | "ONLINE_GATEWAY";
    customerNotes?: string;
    store?: "garments" | "jewellery";
    variantId?: string;
    quantity?: number;
    deferLedger?: boolean;
    deferNotifications?: boolean;
  }
) {
  const paymentMethod = options?.paymentMethod || "MANUAL_UPI";
  const isDirectBuy = Boolean(options?.variantId);

  let store: "garments" | "jewellery" = options?.store || "garments";
  let lineItems: Array<{
    productId: string;
    variantId: string;
    productNameSnapshot: string;
    colourSnapshot: string;
    sizeSnapshot: string;
    skuSnapshot: string;
    unitPrice: Prisma.Decimal;
    quantity: number;
    total: Prisma.Decimal;
    unitCostSnapshot: Prisma.Decimal;
    costTotal: Prisma.Decimal;
    gstRateSnapshot: Prisma.Decimal;
    gstAmount: Prisma.Decimal;
    packagingTotal: Prisma.Decimal;
  }> = [];
  const jewelleryPricingSnapshots: Record<string, JewelleryPricingBreakdown> = {};

  let activeCart: any = null;

  if (isDirectBuy) {
    const rawQty = Number(options?.quantity);
    const buyQty = Number.isFinite(rawQty) ? Math.min(20, Math.max(1, Math.floor(rawQty))) : 1;
    let directVariant = await getDb(store).productVariant.findUnique({
      where: { id: options!.variantId },
      include: { product: true },
    });

    if (!directVariant) {
      const otherStore = store === "jewellery" ? "garments" : "jewellery";
      directVariant = await getDb(otherStore).productVariant.findUnique({
        where: { id: options!.variantId },
        include: { product: true },
      });
      if (directVariant) {
        store = otherStore;
      }
    }

    if (!directVariant || !directVariant.isActive || directVariant.product.status !== "ACTIVE") {
      throw new CheckoutError("OUT_OF_STOCK", "This product is no longer available.");
    }

    if (directVariant.stockQuantity < buyQty) {
      throw new CheckoutError("OUT_OF_STOCK", `Only ${directVariant.stockQuantity} items in stock for this size/colour.`);
    }

    const metalRates = store === "jewellery" ? await getMetalRates() : null;
    const built = buildOrderLineItemAndSnapshot(
      store,
      directVariant.product,
      directVariant,
      buyQty,
      metalRates
    );
    lineItems = [built.lineItem];
    if (built.pricingSnapshot) {
      jewelleryPricingSnapshots[directVariant.id] = built.pricingSnapshot;
    }
  } else {
    // 1. Fetch user's cart from garments and jewellery databases
    const [garmentsCart, jewelleryCart] = await Promise.all([
      getDb("garments").cart.findUnique({
        where: { userId },
        include: { items: { include: { product: true, variant: true } } },
      }),
      getDb("jewellery").cart.findUnique({
        where: { userId },
        include: { items: { include: { product: true, variant: true } } },
      }),
    ]);

    const garmentsItems = garmentsCart?.items || [];
    const jewelleryItems = jewelleryCart?.items || [];

    // Determine active store for this order
    store = options?.store || (jewelleryItems.length > 0 ? "jewellery" : "garments");
    activeCart = store === "jewellery" ? jewelleryCart : garmentsCart;
    let cartItems = activeCart?.items || [];

    if (cartItems.length === 0) {
      // If chosen store cart is empty, check other store as fallback
      const altStore = store === "jewellery" ? "garments" : "jewellery";
      const altCart = altStore === "jewellery" ? jewelleryCart : garmentsCart;
      if (altCart && altCart.items.length > 0) {
        store = altStore;
        activeCart = altCart;
        cartItems = altCart.items;
      }
    }

    if (cartItems.length === 0) {
      throw new CheckoutError("CART_EMPTY", "Your cart is empty.");
    }

    // Check stock availability upfront
    for (const item of cartItems) {
      if (!item.variant.isActive || item.variant.stockQuantity < item.quantity) {
        throw new CheckoutError(
          "OUT_OF_STOCK",
          `Item "${item.product.name} (${item.variant.colour}/${item.variant.size})" has insufficient stock.`
        );
      }
    }

    // Prepare line items using live bullion rates when Jewellery
    const metalRates = store === "jewellery" ? await getMetalRates() : null;
    lineItems = cartItems.map((item: any) => {
      const built = buildOrderLineItemAndSnapshot(
        store,
        item.product,
        item.variant,
        item.quantity,
        metalRates
      );
      if (built.pricingSnapshot && item.variantId) {
        jewelleryPricingSnapshots[item.variantId] = built.pricingSnapshot;
      }
      return built.lineItem;
    });
  }

  const db = getDb(store);

  // Ensure user exists in target store DB and get target store user ID
  const masterUser =
    (await getDb("garments").user.findUnique({ where: { id: userId } }).catch(() => null)) ||
    (await getDb("jewellery").user.findUnique({ where: { id: userId } }).catch(() => null));
  const targetStoreUser = masterUser ? await syncUserToStore(masterUser, store) : await getStoreUser(store);
  const effectiveUserId = targetStoreUser ? targetStoreUser.id : userId;

  // Load selected delivery address
  let address = await db.address.findFirst({
    where: { id: addressId, userId: effectiveUserId },
  });

  if (!address) {
    // Only sync an address across store DBs if it belongs to the same authenticated user email
    const ownerEmail = masterUser?.email || targetStoreUser?.email;
    const otherStore = store === "jewellery" ? "garments" : "jewellery";
    const srcAddress = ownerEmail
      ? await getDb(otherStore).address.findFirst({
          where: { id: addressId, user: { email: ownerEmail } },
        })
      : null;
    if (srcAddress) {
      address = await db.address.upsert({
        where: { id: srcAddress.id },
        update: {
          userId: effectiveUserId,
          fullName: srcAddress.fullName,
          mobileNumber: srcAddress.mobileNumber,
          addressLine1: srcAddress.addressLine1,
          addressLine2: srcAddress.addressLine2,
          city: srcAddress.city,
          state: srcAddress.state,
          pinCode: srcAddress.pinCode,
          landmark: srcAddress.landmark,
          isDefault: srcAddress.isDefault,
        },
        create: {
          id: srcAddress.id,
          userId: effectiveUserId,
          fullName: srcAddress.fullName,
          mobileNumber: srcAddress.mobileNumber,
          addressLine1: srcAddress.addressLine1,
          addressLine2: srcAddress.addressLine2,
          city: srcAddress.city,
          state: srcAddress.state,
          pinCode: srcAddress.pinCode,
          landmark: srcAddress.landmark,
          isDefault: srcAddress.isDefault,
        },
      });
    }
  }

  if (!address) {
    throw new CheckoutError("ADDRESS_NOT_FOUND", "Delivery address not found.");
  }

  const subtotal = lineItems.reduce((sum, item) => sum.add(item.total), new Prisma.Decimal(0));

  // Compute delivery fee
  const deliverySettings = await db.deliverySettings.findFirst().catch(() => null);
  let deliveryCharge = new Prisma.Decimal(49);
  if (deliverySettings) {
    if (deliverySettings.freeDeliveryAbove && subtotal.gte(deliverySettings.freeDeliveryAbove)) {
      deliveryCharge = new Prisma.Decimal(0);
    } else {
      deliveryCharge = deliverySettings.defaultCharge;
    }
  } else if (subtotal.gte(999)) {
    deliveryCharge = new Prisma.Decimal(0);
  }

  // Check payment method availability against PaymentSettings
  const paymentSettings = await db.paymentSettings.findFirst({ where: { isActive: true } }).catch(() => null);

  if (paymentMethod === "MANUAL_UPI" && paymentSettings && paymentSettings.manualUpiEnabled === false) {
    throw new CheckoutError("PAYMENT_METHOD_UNAVAILABLE", "Manual UPI QR payment is currently deactivated. Please choose Instant Online Payment.");
  }

  if (paymentMethod === "COD" && paymentSettings && paymentSettings.codEnabled === false) {
    throw new CheckoutError("PAYMENT_METHOD_UNAVAILABLE", "Cash on Delivery is currently deactivated. Please choose Instant Online Payment.");
  }

  // Add COD fee if applicable
  if (paymentMethod === "COD") {
    if (paymentSettings?.codFee && Number(paymentSettings.codFee) > 0) {
      deliveryCharge = deliveryCharge.add(paymentSettings.codFee);
    }
  }

  // Validate coupon discount if provided
  let discount = new Prisma.Decimal(0);
  let appliedCouponId: string | undefined;
  let appliedCouponCode: string | undefined;
  let appliedCouponUsageLimit: number | null = null;

  if (options?.couponCode) {
    const coupon = await db.coupon.findUnique({
      where: { code: options.couponCode.trim().toUpperCase() },
    }).catch(() => null);

    if (coupon && coupon.isActive) {
      const now = new Date();
      const isStarted = !coupon.startDate || new Date(coupon.startDate) <= now;
      const isNotExpired = !coupon.endDate || new Date(coupon.endDate) >= now;
      const withinLimit = !coupon.usageLimit || coupon.usedCount < coupon.usageLimit;
      const meetsMin = !coupon.minOrderAmount || subtotal.gte(coupon.minOrderAmount);

      if (isStarted && isNotExpired && withinLimit && meetsMin) {
        appliedCouponId = coupon.id;
        appliedCouponCode = coupon.code;
        appliedCouponUsageLimit = coupon.usageLimit ?? null;
        if (coupon.discountType === "PERCENTAGE") {
          let calc = subtotal.mul(coupon.discountValue).div(100);
          if (coupon.maxDiscountAmount && calc.gt(coupon.maxDiscountAmount)) {
            calc = coupon.maxDiscountAmount;
          }
          discount = calc;
        } else {
          discount = coupon.discountValue;
        }
        if (discount.gt(subtotal)) {
          discount = subtotal;
        }
      }
    }
  }

  const tax = new Prisma.Decimal(0);
  const total = subtotal.sub(discount).add(deliveryCharge).add(tax);
  const orderNumber = await generateOrderNumber(store);

  // Status mapping based on payment method
  const initialOrderStatus =
    paymentMethod === "COD"
      ? "CONFIRMED"
      : "PENDING_PAYMENT";

  const initialPaymentStatus = "PAYMENT_PENDING";

  try {
    const order = await db.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          userId: effectiveUserId,
          status: initialOrderStatus,
          paymentMethod,
          subtotal,
          discount,
          deliveryCharge,
          tax,
          total,
          couponId: appliedCouponId,
          couponCode: appliedCouponCode,
          couponDiscount: discount.gt(0) ? discount : undefined,
          customerNotes: options?.customerNotes,
          addressId: address.id,
          shippingAddressSnapshot: {
            fullName: address.fullName,
            mobileNumber: address.mobileNumber,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2,
            city: address.city,
            state: address.state,
            pinCode: address.pinCode,
            landmark: address.landmark,
            ...(Object.keys(jewelleryPricingSnapshots).length > 0
              ? { _jewelleryPricing: jewelleryPricingSnapshots }
              : {}),
          },
          items: {
            create: lineItems,
          },
        },
        include: {
          items: true,
          user: true,
        },
      });

      // Atomically increment coupon usage count only while within usageLimit
      if (appliedCouponId) {
        const couponUpdate = await tx.coupon.updateMany({
          where: {
            id: appliedCouponId,
            isActive: true,
            ...(appliedCouponUsageLimit !== null ? { usedCount: { lt: appliedCouponUsageLimit } } : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (couponUpdate.count === 0) {
          throw new CheckoutError("COUPON_EXHAUSTED", "This coupon has reached its usage limit.");
        }
      }

      // Reserve stock immediately
      for (const item of lineItems) {
        await decrementStock(tx, item.variantId, item.quantity, {
          type: "SALE",
          orderId: createdOrder.id,
          notes: `Reserved for order ${orderNumber} (${paymentMethod})`,
        });
      }

      // Create Payment record
      await tx.payment.create({
        data: {
          orderId: createdOrder.id,
          method: paymentMethod === "COD" ? "COD" : paymentMethod === "ONLINE_GATEWAY" ? "ONLINE_GATEWAY" : "MANUAL_UPI",
          amount: total,
          status: initialPaymentStatus,
          verifiedAt: null,
        },
      });

      // Clear purchased items from user's cart immediately for COD orders
      if (paymentMethod === "COD") {
        const purchasedVariantIds = lineItems
          .map((i) => i.variantId)
          .filter((id): id is string => Boolean(id));
        if (purchasedVariantIds.length > 0) {
          const userCart = await tx.cart.findUnique({ where: { userId: effectiveUserId } });
          if (userCart) {
            await tx.cartItem.deleteMany({
              where: {
                cartId: userCart.id,
                variantId: { in: purchasedVariantIds },
              },
            });
          }
        }
      }

      return createdOrder;
    });

    // Persist initial OrderFinanceLedger P&L breakdown in this store DB unless deferred to background after()
    if (!options?.deferLedger) {
      await recomputeOrderFinanceLedger(store, order.id, undefined, db).catch((ledgerErr) => {
        console.error("Failed to create initial finance ledger row:", ledgerErr);
      });
    }

    // Dispatch background notifications asynchronously ONLY for confirmed orders when caller didn't schedule via after()
    if (order.status === "CONFIRMED" && !options?.deferNotifications) {
      void (async () => {
        try {
          const fullOrder = await db.order.findUnique({
            where: { id: order.id },
            include: { user: true, items: true, payment: true },
          });

          if (fullOrder) {
            sendOrderPlacedEmail(fullOrder, store).catch((err) => {
              console.error("Order placed email failed to dispatch:", err);
            });

            const phone = fullOrder.user.phone || (fullOrder.shippingAddressSnapshot as any)?.mobileNumber;
            if (phone) {
              sendMobileSms({
                to: phone,
                message: formatOrderPlacedSms(fullOrder, store),
                templateType: "ORDER_PLACED",
                store,
              }).catch((smsErr) => {
                console.error("Order placed SMS failed to dispatch:", smsErr);
              });
            }

            try {
              const { buffer, invoiceNumber } = await generateInvoiceBufferForOrder(order.id);
              sendPaymentVerifiedEmail(fullOrder, buffer, `JYOMERA-Invoice-${order.orderNumber}-${invoiceNumber}.pdf`, store).catch((err) => {
                console.error("Payment verified email failed to dispatch:", err);
              });
            } catch (invoiceErr) {
              console.error("Invoice generation deferred:", invoiceErr);
            }
          }
        } catch (bgErr) {
          console.error("Background order notification error:", bgErr);
        }
      })();
    }

    return order;
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      throw new CheckoutError("OUT_OF_STOCK", "One or more items went out of stock. Please review your cart.");
    }
    throw err;
  }
}
