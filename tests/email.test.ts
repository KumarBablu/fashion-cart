import { describe, it, expect } from "vitest";
import {
  welcomeEmailTemplate,
  passwordResetEmailTemplate,
  passwordChangedEmailTemplate,
  orderPlacedEmailTemplate,
  orderShippedEmailTemplate,
  contactInquiryEmailTemplate,
  orderPendingPaymentEmailTemplate,
  refundProcessedEmailTemplate,
  orderRejectedEmailTemplate,
} from "@/lib/email/templates";

describe("Email Templates", () => {
  it("renders welcome email template with name and welcome coupon", () => {
    const html = welcomeEmailTemplate("Asha Verma");
    expect(html).toContain("Asha Verma");
    expect(html).toContain("FIRST10");
    expect(html).toContain("JYOMERA");
    expect(html).not.toContain(".svg");
  });

  it("renders password reset template with recovery link and 6-digit code", () => {
    const html = passwordResetEmailTemplate("Asha Verma", "/reset-password?token=abc123xyz", "582914");
    expect(html).toContain("Asha Verma");
    expect(html).toContain("582914");
    expect(html).toContain("/reset-password?token=abc123xyz");
  });

  it("renders password changed notification email", () => {
    const html = passwordChangedEmailTemplate("Asha Verma");
    expect(html).toContain("Password Updated");
    expect(html).toContain("Asha Verma");
  });

  it("renders order placed email template with items breakdown", () => {
    const mockOrder = {
      id: "ord_123",
      orderNumber: "FC-2026-9021",
      subtotal: 1299,
      discount: 200,
      deliveryCharge: 0,
      total: 1099,
      paymentMethod: "MANUAL_UPI",
      status: "PENDING_PAYMENT",
      user: { name: "Asha Verma", email: "asha@example.com" },
      shippingAddressSnapshot: {
        fullName: "Asha Verma",
        mobileNumber: "9876543210",
        addressLine1: "123 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560001",
      },
      items: [
        {
          productNameSnapshot: "Classic Oxford Cotton Shirt",
          colourSnapshot: "Sky Blue",
          sizeSnapshot: "M",
          quantity: 1,
          unitPrice: 1299,
          total: 1299,
        },
      ],
    };

    const html = orderPlacedEmailTemplate(mockOrder);
    expect(html).toContain("FC-2026-9021");
    expect(html).toContain("Classic Oxford Cotton Shirt");
    expect(html).toContain("Sky Blue");
    expect(html).toContain("₹1,099");
  });

  it("renders order shipped template with tracking number", () => {
    const mockOrder = {
      id: "ord_123",
      orderNumber: "FC-2026-9021",
      subtotal: 1299,
      discount: 0,
      deliveryCharge: 0,
      total: 1299,
      paymentMethod: "COD",
      status: "SHIPPED",
      user: { name: "Asha Verma", email: "asha@example.com" },
      shippingAddressSnapshot: {
        fullName: "Asha Verma",
        mobileNumber: "9876543210",
        addressLine1: "123 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560001",
      },
      items: [],
    };

    const html = orderShippedEmailTemplate(mockOrder, "BlueDart", "BD9827391823");
    expect(html).toContain("FC-2026-9021");
    expect(html).toContain("BlueDart");
    expect(html).toContain("BD9827391823");
  });

  it("renders contact form inquiry template", () => {
    const html = contactInquiryEmailTemplate("Rahul", "rahul@example.com", "Bulk Order Sizing", "Need 20 shirts for event");
    expect(html).toContain("Rahul");
    expect(html).toContain("rahul@example.com");
    expect(html).toContain("Bulk Order Sizing");
    expect(html).toContain("Need 20 shirts for event");
  });

  it("renders pending payment template scoped to jewellery store", () => {
    const mockOrder = {
      id: "ord_jwl_1",
      orderNumber: "JYO-JWL-1002",
      subtotal: 198,
      discount: 0,
      deliveryCharge: 0,
      total: 198,
      paymentMethod: "RAZORPAY",
      status: "PENDING_PAYMENT",
      user: { name: "Bablu Kumar", email: "bablusoni.in@gmail.com" },
      shippingAddressSnapshot: {
        fullName: "Bablu Kumar",
        mobileNumber: "9931419944",
        addressLine1: "Main Road",
        city: "Patna",
        state: "Bihar",
        pinCode: "800001",
      },
      items: [],
    };

    const html = orderPendingPaymentEmailTemplate(mockOrder, "jewellery");
    expect(html).toContain("JYO-JWL-1002");
    expect(html).toContain("Bablu Kumar");
    expect(html).toContain("Imperial Jewellery Maison");
    expect(html).toContain("/checkout/ord_jwl_1/payment?store=jewellery");
  });

  it("renders refund processed template with reference and store link", () => {
    const html = refundProcessedEmailTemplate(
      {
        id: "ord_ref_9",
        orderNumber: "JYO-GRM-5501",
        total: 1499,
        user: { name: "Bablu Kumar" },
      },
      {
        refundAmount: 1499,
        refundStatus: "PROCESSED",
        refundId: "rfnd_Test12345",
        refundArn: "ARN99887766",
        reason: "Customer cancelled prepaid order",
      },
      "jewellery"
    );

    expect(html).toContain("Refund Completed");
    expect(html).toContain("JYO-GRM-5501");
    expect(html).toContain("₹1,499");
    expect(html).toContain("rfnd_Test12345");
    expect(html).toContain("ARN99887766");
    expect(html).toContain("/account/orders/ord_ref_9?store=jewellery");
  });

  it("renders order rejected template with apology, auto-refund, and credit timeline", () => {
    const html = orderRejectedEmailTemplate(
      {
        id: "ord_rej_1",
        orderNumber: "JYO-JW-2026-000015",
        total: 198,
        user: { name: "Bablu Kumar" },
      },
      {
        reason: "Quality Control Check Failed Before Dispatch",
        apologyNote: "We sincerely apologize that this piece did not pass our final clasp inspection.",
        isPrepaid: true,
        refundAmount: 198,
        refundStatus: "INITIATED",
        refundId: "rfnd_Rej12345",
        creditTimeline: "UPI: Within 2–24 hours to your bank account",
      },
      "jewellery"
    );

    expect(html).toContain("JYO-JW-2026-000015");
    expect(html).toContain("Quality Control Check Failed Before Dispatch");
    expect(html).toContain("clasp inspection");
    expect(html).toContain("rfnd_Rej12345");
    expect(html).toContain("UPI: Within 2–24 hours");
    expect(html).toContain("/account/orders/ord_rej_1?store=jewellery");
  });
});
