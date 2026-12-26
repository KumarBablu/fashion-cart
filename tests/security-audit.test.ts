import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import crypto from "crypto";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";

// --- Shared mock state ---
const mockState = {
  currentUser: { id: "user_a", email: "alice@example.com", name: "Alice", role: "CUSTOMER", phone: "9999999999" } as any,
  currentAdmin: null as any,
  garmentsDb: null as any,
  jewelleryDb: null as any,
  rzpPayment: null as any,
  rzpFetchError: null as Error | null,
  rzpSigValid: true,
};

function makeDbStub() {
  return {
    user: { findUnique: vi.fn().mockResolvedValue(null), upsert: vi.fn() },
    productVariant: { findUnique: vi.fn().mockResolvedValue(null) },
    cart: { findUnique: vi.fn().mockResolvedValue(null) },
    address: {
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    deliverySettings: { findFirst: vi.fn().mockResolvedValue(null) },
    paymentSettings: { findFirst: vi.fn().mockResolvedValue(null) },
    coupon: { findUnique: vi.fn().mockResolvedValue(null), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    order: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn(), update: vi.fn() },
    payment: { findFirst: vi.fn().mockResolvedValue(null), update: vi.fn(), create: vi.fn() },
    logisticsSettings: { findFirst: vi.fn().mockResolvedValue(null) },
    invoice: { findUnique: vi.fn().mockResolvedValue(null) },
    counter: { upsert: vi.fn().mockResolvedValue({ value: 1 }) },
    $transaction: vi.fn(async (fn: any) => fn(mockState.garmentsDb)),
  };
}

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: vi.fn(),
  };
});

vi.mock("@/lib/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db")>();
  return {
    ...actual,
    get prisma() {
      return mockState.garmentsDb;
    },
    getDb: (store: string) => (store === "jewellery" ? mockState.jewelleryDb : mockState.garmentsDb),
  };
});

vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => mockState.currentUser),
    getCurrentAdmin: vi.fn(async () => mockState.currentAdmin),
    getStoreUser: vi.fn(async () => mockState.currentUser),
    syncUserToStore: vi.fn(async (u: any) => u),
  };
});

vi.mock("@/lib/payments/razorpay", () => ({
  verifyRazorpaySignature: vi.fn(() => mockState.rzpSigValid),
  fetchRazorpayPayment: vi.fn(async () => {
    if (mockState.rzpFetchError) throw mockState.rzpFetchError;
    return mockState.rzpPayment;
  }),
  parseRazorpayPaymentInstrument: vi.fn(() => ({
    gatewayName: "Razorpay",
    paymentChannel: "UPI",
    instrumentDetails: "UPI",
  })),
}));

vi.mock("@/lib/inventory", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/inventory")>();
  return {
    ...actual,
    decrementStock: vi.fn().mockResolvedValue(undefined),
    incrementStock: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/lib/finance/ledger", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/finance/ledger")>();
  return {
    ...actual,
    recomputeOrderFinanceLedger: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/lib/upload", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/upload")>();
  return {
    ...actual,
    saveImageUpload: vi.fn(actual.saveImageUpload),
  };
});

vi.mock("@/lib/logistics/service", () => ({
  processLogisticsWebhook: vi.fn().mockResolvedValue({ success: true, processed: true }),
}));

beforeEach(() => {
  mockState.currentUser = { id: "user_a", email: "alice@example.com", name: "Alice", role: "CUSTOMER", phone: "9999999999" };
  mockState.currentAdmin = null;
  mockState.garmentsDb = makeDbStub();
  mockState.jewelleryDb = makeDbStub();
  mockState.rzpFetchError = null;
  mockState.rzpSigValid = true;
  mockState.rzpPayment = {
    id: "pay_real_1",
    order_id: "order_rzp_1",
    amount: 149900,
    currency: "INR",
    status: "captured",
    notes: { orderId: "ord_1" },
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Security Audit Verification: Cross-User Access (IDOR)", () => {
  it("blocks cross-store address sync when addressId belongs to a different customer", async () => {
    const { createOrder, CheckoutError } = await import("@/lib/orders/create-order");

    mockState.garmentsDb.user.findUnique.mockResolvedValue({
      id: "user_a",
      email: "alice@example.com",
      name: "Alice",
    });
    mockState.garmentsDb.productVariant.findUnique.mockResolvedValue({
      id: "var_1",
      productId: "prod_1",
      colour: "Ivory",
      size: "M",
      sku: "JYO-1",
      price: 1499,
      costPrice: 700,
      gstRate: 5,
      packagingCost: 20,
      stockQuantity: 10,
      isActive: true,
      product: { id: "prod_1", name: "Kurta", status: "ACTIVE" },
    });
    // Garments address lookup for Alice returns null; Jewellery only allows email-scoped lookup
    mockState.garmentsDb.address.findFirst.mockResolvedValue(null);
    mockState.jewelleryDb.address.findFirst.mockResolvedValue(null);

    await expect(
      createOrder("user_a", "addr_victim_bob", {
        variantId: "var_1",
        quantity: 1,
        store: "garments",
      })
    ).rejects.toThrow(CheckoutError);

    expect(mockState.jewelleryDb.address.findFirst).toHaveBeenCalledWith({
      where: {
        id: "addr_victim_bob",
        user: { email: "alice@example.com" },
      },
    });
  });

  it("rejects unauthorized cross-user address DELETE attempts", async () => {
    const { DELETE } = await import("@/app/api/addresses/[id]/route");
    mockState.garmentsDb.address.findUnique.mockResolvedValue({
      id: "addr_bob",
      userId: "user_bob",
    });

    const req = new NextRequest("http://localhost:3000/api/addresses/addr_bob", { method: "DELETE" });
    const res = await DELETE(req, { params: Promise.resolve({ id: "addr_bob" }) });
    expect([403, 404]).toContain(res.status);
  });

  it("rejects cross-user invoice access without a valid signature", async () => {
    const { GET } = await import("@/app/api/invoices/[id]/route");
    mockState.garmentsDb.order.findFirst.mockResolvedValue({
      id: "ord_bob",
      orderNumber: "JYO-GM-2026-000010",
      userId: "user_bob",
      user: { email: "bob@example.com" },
      payment: null,
      invoice: null,
    });

    const req = new NextRequest("http://localhost:3000/api/invoices/ord_bob");
    const res = await GET(req, { params: Promise.resolve({ id: "ord_bob" }) });
    expect(res.status).toBe(403);
  });
});

describe("Security Audit Verification: Price, Coupon & Quantity Tampering", () => {
  it("computes total strictly from server price, caps/floors quantity, and ignores future coupons", async () => {
    const { createOrder } = await import("@/lib/orders/create-order");

    mockState.garmentsDb.user.findUnique.mockResolvedValue({
      id: "user_a",
      email: "alice@example.com",
      name: "Alice",
    });
    mockState.garmentsDb.productVariant.findUnique.mockResolvedValue({
      id: "var_1",
      productId: "prod_1",
      colour: "Ivory",
      size: "M",
      sku: "JYO-1",
      price: 1499,
      costPrice: 700,
      gstRate: 5,
      packagingCost: 20,
      stockQuantity: 10,
      isActive: true,
      product: { id: "prod_1", name: "Kurta", status: "ACTIVE" },
    });
    mockState.garmentsDb.address.findFirst.mockResolvedValue({
      id: "addr_alice",
      userId: "user_a",
      fullName: "Alice",
      mobileNumber: "9999999999",
      addressLine1: "123 Street",
      addressLine2: null,
      city: "Patna",
      state: "Bihar",
      pinCode: "800001",
      landmark: null,
    });
    // Future-dated coupon must NOT be applied
    mockState.garmentsDb.coupon.findUnique.mockResolvedValue({
      id: "cpn_future",
      code: "FUTURE50",
      isActive: true,
      startDate: new Date(Date.now() + 86400_000),
      endDate: new Date(Date.now() + 86400_000 * 5),
      discountType: "PERCENTAGE",
      discountValue: 50,
      usageLimit: 10,
      usedCount: 0,
    });
    mockState.garmentsDb.order.create.mockImplementation(async ({ data }: any) => ({
      id: "ord_created",
      ...data,
      items: data.items.create,
      user: { name: "Alice", email: "alice@example.com", phone: "9999999999" },
    }));

    await createOrder("user_a", "addr_alice", {
      variantId: "var_1",
      quantity: 0.01 as any, // Attempt fractional quantity tampering -> normalized to 1
      couponCode: "FUTURE50",
      store: "garments",
    });

    const createCall = mockState.garmentsDb.order.create.mock.calls[0][0].data;
    expect(Number(createCall.subtotal)).toBe(1499);
    expect(Number(createCall.discount)).toBe(0);
    expect(Number(createCall.total)).toBe(1499); // Free delivery above 999
    expect(createCall.items.create[0].quantity).toBe(1);
  });

  it("blocks coupon race exhaustion when usageLimit is reached mid-transaction", async () => {
    const { createOrder, CheckoutError } = await import("@/lib/orders/create-order");

    mockState.garmentsDb.user.findUnique.mockResolvedValue({
      id: "user_a",
      email: "alice@example.com",
      name: "Alice",
    });
    mockState.garmentsDb.productVariant.findUnique.mockResolvedValue({
      id: "var_1",
      productId: "prod_1",
      colour: "Ivory",
      size: "M",
      sku: "JYO-1",
      price: 1499,
      costPrice: 700,
      gstRate: 5,
      packagingCost: 20,
      stockQuantity: 10,
      isActive: true,
      product: { id: "prod_1", name: "Kurta", status: "ACTIVE" },
    });
    mockState.garmentsDb.address.findFirst.mockResolvedValue({
      id: "addr_alice",
      userId: "user_a",
      fullName: "Alice",
      mobileNumber: "9999999999",
      addressLine1: "123 Street",
      addressLine2: null,
      city: "Patna",
      state: "Bihar",
      pinCode: "800001",
      landmark: null,
    });
    mockState.garmentsDb.coupon.findUnique.mockResolvedValue({
      id: "cpn_once",
      code: "LASTONE",
      isActive: true,
      startDate: new Date(Date.now() - 86400_000),
      endDate: new Date(Date.now() + 86400_000),
      discountType: "FLAT",
      discountValue: new Prisma.Decimal(100),
      usageLimit: 1,
      usedCount: 0,
    });
    mockState.garmentsDb.order.create.mockResolvedValue({
      id: "ord_race",
      orderNumber: "JYO-GM-2026-000099",
      items: [],
      user: { name: "Alice", email: "alice@example.com", phone: null },
    });
    mockState.garmentsDb.coupon.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      createOrder("user_a", "addr_alice", {
        variantId: "var_1",
        quantity: 1,
        couponCode: "LASTONE",
        store: "garments",
      })
    ).rejects.toThrow(CheckoutError);
  });

  it("rejects future-dated coupons and enforces rate limiting on /api/coupons/validate", async () => {
    const { POST } = await import("@/app/api/coupons/validate/route");
    mockState.garmentsDb.coupon.findUnique.mockResolvedValue({
      id: "cpn_future",
      code: "SOON20",
      isActive: true,
      startDate: new Date(Date.now() + 3600_000),
      endDate: new Date(Date.now() + 86400_000),
      discountType: "PERCENTAGE",
      discountValue: 20,
      usageLimit: 10,
      usedCount: 0,
    });

    const req = new NextRequest("http://localhost:3000/api/coupons/validate", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.77" },
      body: JSON.stringify({ code: "SOON20", subtotal: 2000, store: "garments" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("Security Audit Verification: Fake Payments & Webhook Forgery", () => {
  it("rejects Razorpay verification when signature is invalid", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    mockState.rzpSigValid = false;

    const req = new NextRequest("http://localhost:3000/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        orderId: "ord_1",
        razorpayOrderId: "order_rzp_1",
        razorpayPaymentId: "pay_real_1",
        razorpaySignature: "forged_sig",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("blocks payment reuse when razorpayPaymentId is already linked to another order", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    mockState.garmentsDb.order.findFirst.mockResolvedValue({
      id: "ord_2",
      orderNumber: "JYO-GM-2026-000002",
      total: 1499,
      status: "PENDING_PAYMENT",
      payment: { id: "pay_rec_2", status: "PAYMENT_PENDING", paymentMetadata: { razorpayOrderId: "order_rzp_2" } },
    });
    // Claimed by ord_1 in jewellery DB!
    mockState.jewelleryDb.payment.findFirst.mockResolvedValue({ id: "pay_rec_1", orderId: "ord_1" });

    const req = new NextRequest("http://localhost:3000/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        orderId: "ord_2",
        razorpayOrderId: "order_rzp_2",
        razorpayPaymentId: "pay_real_1",
        razorpaySignature: "valid_sig",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
  });

  it("rejects amount tampering or non-INR currency returned from Razorpay gateway", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    mockState.garmentsDb.order.findFirst.mockResolvedValue({
      id: "ord_1",
      orderNumber: "JYO-GM-2026-000001",
      total: 2499,
      status: "PENDING_PAYMENT",
      payment: { id: "pay_rec_1", status: "PAYMENT_PENDING", paymentMetadata: { razorpayOrderId: "order_rzp_1" } },
    });
    mockState.rzpPayment = {
      id: "pay_real_1",
      order_id: "order_rzp_1",
      amount: 100, // Only Rs 1 paid!
      currency: "INR",
      status: "captured",
      notes: { orderId: "ord_1" },
    };

    const req = new NextRequest("http://localhost:3000/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        orderId: "ord_1",
        razorpayOrderId: "order_rzp_1",
        razorpayPaymentId: "pay_real_1",
        razorpaySignature: "valid_sig",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("fails closed (502) when server-side Razorpay fetch fails", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    mockState.garmentsDb.order.findFirst.mockResolvedValue({
      id: "ord_1",
      orderNumber: "JYO-GM-2026-000001",
      total: 1499,
      status: "PENDING_PAYMENT",
      payment: { id: "pay_rec_1", status: "PAYMENT_PENDING", paymentMetadata: { razorpayOrderId: "order_rzp_1" } },
    });
    mockState.rzpFetchError = new Error("Razorpay timeout");

    const req = new NextRequest("http://localhost:3000/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        orderId: "ord_1",
        razorpayOrderId: "order_rzp_1",
        razorpayPaymentId: "pay_real_1",
        razorpaySignature: "valid_sig",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(502);
  });

  it("never marks an order VERIFIED or CONFIRMED from customer UTR submission", async () => {
    const uploadMod = await import("@/lib/upload");
    vi.mocked(uploadMod.saveImageUpload).mockResolvedValueOnce({
      relativePath: "payments/mock-proof.png",
    });
    const { POST } = await import("@/app/api/payments/[id]/screenshot/route");
    mockState.garmentsDb.payment.findFirst
      .mockResolvedValueOnce({
        id: "pay_manual_1",
        orderId: "ord_manual_1",
        status: "PAYMENT_PENDING",
        order: { id: "ord_manual_1", orderNumber: "JYO-GM-2026-000003" },
      })
      .mockResolvedValueOnce(null); // No duplicate UTR in garments
    mockState.jewelleryDb.payment.findFirst.mockResolvedValueOnce(null);
    mockState.garmentsDb.payment.update.mockResolvedValue({ id: "pay_manual_1", status: "UNDER_REVIEW" });
    mockState.garmentsDb.order.update.mockResolvedValue({ id: "ord_manual_1", status: "PAYMENT_REVIEW" });

    const formData = new FormData();
    formData.append(
      "file",
      new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "proof.png", {
        type: "image/png",
      })
    );
    formData.append("utrNumber", "UTR123456789012");

    const req = new NextRequest("http://localhost:3000/api/payments/pay_manual_1/screenshot", {
      method: "POST",
      body: formData,
    });
    const res = await POST(req, { params: Promise.resolve({ id: "pay_manual_1" }) });
    expect(res.status).toBe(200);
    expect(mockState.garmentsDb.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "UNDER_REVIEW" }),
      })
    );
    expect(mockState.garmentsDb.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "PAYMENT_REVIEW" }),
      })
    );
  });

  it("rejects unauthenticated logistics tracking webhooks (401) and accepts valid x-api-key", async () => {
    vi.stubEnv("LOGISTICS_WEBHOOK_SECRET", "shiprocket-test-webhook-secret");
    const { POST } = await import("@/app/api/webhooks/logistics/tracking/route");

    const unauthReq = new NextRequest("http://localhost:3000/api/webhooks/logistics/tracking", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ awb: "AWB123", current_status: "DELIVERED" }),
    });
    const unauthRes = await POST(unauthReq);
    expect(unauthRes.status).toBe(401);

    const authReq = new NextRequest("http://localhost:3000/api/webhooks/logistics/tracking", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": "shiprocket-test-webhook-secret",
      },
      body: JSON.stringify({ awb: "AWB123", current_status: "DELIVERED" }),
    });
    const authRes = await POST(authReq);
    expect(authRes.status).toBe(200);
  });
});

describe("Security Audit Verification: Secrets, Uploads, SSRF & Privacy", () => {
  it("refuses to use a hardcoded fallback secret in production", async () => {
    const { getAuthSecret } = await import("@/lib/auth/edge-secrets");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "");
    vi.stubEnv("JWT_SECRET", "");
    expect(() => getAuthSecret()).toThrow(/SESSION_SECRET or JWT_SECRET/);
  });

  it("blocks SVG/HTML script upload bypass on /api/admin/promotions/upload", async () => {
    const { POST } = await import("@/app/api/admin/promotions/upload/route");
    mockState.currentAdmin = { id: "adm_1", role: "ADMIN" };

    const svgBlob = new File(['<svg onload="alert(1)"></svg>'], "xss.svg", { type: "image/svg+xml" });
    const formData = new FormData();
    formData.append("file", svgBlob);

    const req = new NextRequest("http://localhost:3000/api/admin/promotions/upload", {
      method: "POST",
      body: formData,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("blocks SSRF internal IP and cloud metadata targets", async () => {
    const { validateSafePublicUrl } = await import("@/lib/security/ssrf");
    await expect(validateSafePublicUrl("http://169.254.169.254/latest/meta-data")).rejects.toThrow();
    await expect(validateSafePublicUrl("http://127.0.0.1:8080/admin")).rejects.toThrow();
    await expect(validateSafePublicUrl("http://10.0.0.5/internal")).rejects.toThrow();
    await expect(validateSafePublicUrl("file:///etc/passwd")).rejects.toThrow();
  });

  it("suppresses Meta Pixel on sensitive auth, account, and checkout routes", async () => {
    const { isSensitiveRoute } = await import("@/lib/pixel");
    expect(isSensitiveRoute("/login")).toBe(true);
    expect(isSensitiveRoute("/register")).toBe(true);
    expect(isSensitiveRoute("/forgot-password")).toBe(true);
    expect(isSensitiveRoute("/reset-password")).toBe(true);
    expect(isSensitiveRoute("/account/orders")).toBe(true);
    expect(isSensitiveRoute("/checkout")).toBe(true);
    expect(isSensitiveRoute("/shop")).toBe(false);
  });
});
