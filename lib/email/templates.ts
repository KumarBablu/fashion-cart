import { formatINR } from "@/lib/format";

const BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null) ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
  "https://jyomera.vercel.app";

type StoreKey = "garments" | "jewellery";

function storeQs(store?: StoreKey): string {
  return store === "jewellery" ? "?store=jewellery" : "";
}

function storeSubtitle(store?: StoreKey): string {
  return store === "jewellery"
    ? "JYOMERA · Imperial Jewellery Maison"
    : "JYOMERA · Fine Apparel &amp; Couture Atelier";
}

function layout(title: string, content: string, store?: StoreKey) {
  const isJewel = store === "jewellery";
  const headerBg = isJewel ? "#171B24" : "#0F3D3E";
  const subColor = isJewel ? "#D4B46A" : "#C8A464";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; color: #141416; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E7DFD5; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(20, 20, 22, 0.08); }
    .header { background-color: ${headerBg}; padding: 28px 24px; text-align: center; }
    .brand { font-size: 22px; font-weight: 800; color: #FFFFFF; letter-spacing: 1px; }
    .body { padding: 32px 24px; line-height: 1.6; font-size: 14px; color: #3A3D45; }
    .button { display: inline-block; padding: 13px 32px; background-color: #141416; color: #FFFFFF !important; text-decoration: none; border-radius: 9999px; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; margin: 20px 0; text-align: center; border: 1px solid #C59B27; box-shadow: 0 4px 12px rgba(197, 155, 39, 0.25); }
    .card { background-color: #FAF8F5; border: 1px solid #E7DFD5; border-radius: 12px; padding: 16px; margin: 20px 0; }
    .table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; }
    .table th { text-align: left; padding: 10px 8px; border-bottom: 1px solid #E7DFD5; color: #787C87; font-size: 11px; text-transform: uppercase; }
    .table td { padding: 12px 8px; border-bottom: 1px solid #F4EFEA; color: #141416; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; background-color: #FBF4E2; color: #8E6C0C; border: 1px solid #C59B27; }
    .code-box { font-family: monospace; font-size: 24px; font-weight: 800; letter-spacing: 6px; color: #141416; background: #F4EFEA; padding: 16px; border-radius: 12px; text-align: center; border: 1px dashed #C59B27; margin: 16px 0; }
    .footer { padding: 24px; text-align: center; font-size: 12px; color: #787C87; border-top: 1px solid #E7DFD5; background-color: #FAF8F5; }
    .footer a { color: #141416; text-decoration: underline; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header" style="background-color: ${headerBg};">
      <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 26px; font-weight: 800; color: #FFFFFF; letter-spacing: 6px; margin-bottom: 4px;">JYOMERA</div>
      <div style="font-size: 10px; color: ${subColor}; margin-top: 4px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700;">${storeSubtitle(store)}</div>
    </div>
    <div class="body">
      ${content}
    </div>
    <div class="footer">
      <p style="margin: 0 0 6px 0;">&copy; ${new Date().getFullYear()} JYOMERA Boutique. All rights reserved.</p>
      <p style="margin: 0;">Need assistance? Contact us at <a href="mailto:jyomera.support@gmail.com">jyomera.support@gmail.com</a></p>
    </div>
  </div>
</body>
</html>`;
}

// 1. Welcome Email
export function welcomeEmailTemplate(name: string, store?: StoreKey) {
  const qs = storeQs(store);
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Welcome to JYOMERA, ${name}</h2>
    <p>Thank you for creating your account with our <strong>Garments Boutique</strong> and <strong>Imperial Jewellery Maison</strong>.</p>
    
    <div class="card">
      <h3 style="color: #0F172A; margin-top: 0; font-size: 14px;">First-Order Courtesy Code</h3>
      <p style="margin: 4px 0 12px 0;">You can apply code <strong style="color: #0F172A; font-family: monospace; background: #E2E8F0; padding: 2px 6px; border-radius: 4px;">FIRST10</strong> on your first order at checkout for 10% savings.</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/shop${qs}" class="button">Start Shopping →</a>
    </div>

    <p style="font-size: 12px; color: #64748B;">You can manage your saved addresses, track real-time orders, and view invoices anytime from your <a href="${BASE_URL}/account${qs}" style="color: #0F172A;">Account Dashboard</a>.</p>
  `;
  return layout("Welcome to JYOMERA", content, store);
}

// 2. Password Reset / Account Recovery Email
export function passwordResetEmailTemplate(name: string, resetUrl: string, recoveryCode: string) {
  const fullUrl = resetUrl.startsWith("http") ? resetUrl : `${BASE_URL}${resetUrl}`;
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Reset Your Password</h2>
    <p>Hello ${name},</p>
    <p>We received a request to reset the password for your JYOMERA account. Use your 6-digit recovery code or click the button below to update your password:</p>

    <div class="code-box">
      ${recoveryCode}
    </div>

    <div style="text-align: center;">
      <a href="${fullUrl}" class="button">Reset Password →</a>
    </div>

    <p style="font-size: 12px; color: #64748B;">This link and recovery code will expire in <strong>20 minutes</strong>. If you did not make this request, you can safely ignore this email.</p>
  `;
  return layout("Reset Your JYOMERA Password", content);
}

// 3. Password Changed Confirmation
export function passwordChangedEmailTemplate(name: string) {
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Security Alert: Password Updated</h2>
    <p>Hello ${name},</p>
    <p>The password for your JYOMERA account was recently updated. All previous sessions have been invalidated for your protection.</p>
    
    <div class="card">
      <p style="margin: 0; font-size: 13px;">If you performed this change, no further action is required. If you did not authorize this change, please contact us immediately at <a href="mailto:jyomera.support@gmail.com" style="color: #0F172A;">jyomera.support@gmail.com</a>.</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/login" class="button">Sign In Now →</a>
    </div>
  `;
  return layout("Password Changed Successfully", content);
}

type OrderItemSummary = {
  productNameSnapshot: string;
  colourSnapshot: string;
  sizeSnapshot: string;
  quantity: number;
  unitPrice: number | string;
  total: number | string;
};

type OrderDataSummary = {
  id: string;
  orderNumber: string;
  subtotal: number | string;
  discount: number | string;
  deliveryCharge: number | string;
  total: number | string;
  paymentMethod: string;
  status: string;
  items: OrderItemSummary[];
  user: { name: string; email: string };
  shippingAddressSnapshot: {
    fullName: string;
    mobileNumber: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    pinCode: string;
  };
};

// 4. Order Placed / Receipt Email
export function orderPlacedEmailTemplate(order: OrderDataSummary, store?: StoreKey) {
  const qs = storeQs(store);
  const addr = order.shippingAddressSnapshot;
  const itemsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td>
          <strong>${item.productNameSnapshot}</strong><br />
          <span style="font-size: 11px; color: #64748B;">${item.colourSnapshot} · Size ${item.sizeSnapshot}</span>
        </td>
        <td style="text-align: center;">${item.quantity}</td>
        <td style="text-align: right;">${formatINR(item.total)}</td>
      </tr>
    `
    )
    .join("");

  const content = `
    <h2 style="color: #0F172A; margin: 0;">Order Confirmed! 🛍️</h2>
    <p style="margin-top: 6px;">Thank you for your order, ${order.user.name}! We have received order <strong>#${order.orderNumber}</strong>.</p>

    <div class="card">
      <table class="table">
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Price</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div style="border-top: 1px solid #E2E8F0; padding-top: 12px; font-size: 13px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span style="color: #64748B;">Subtotal</span>
          <span>${formatINR(order.subtotal)}</span>
        </div>
        ${
          Number(order.discount) > 0
            ? `<div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #16A34A;">
                <span>Coupon Discount</span>
                <span>- ${formatINR(order.discount)}</span>
              </div>`
            : ""
        }
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span style="color: #64748B;">Express Delivery</span>
          <span>${Number(order.deliveryCharge) === 0 ? "FREE" : formatINR(order.deliveryCharge)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 15px; font-weight: 800; color: #0F172A; padding-top: 8px; border-top: 1px solid #E2E8F0; margin-top: 8px;">
          <span>Total Amount</span>
          <span>${formatINR(order.total)}</span>
        </div>
      </div>
    </div>

    <div class="card">
      <h4 style="margin: 0 0 6px 0; color: #0F172A; font-size: 12px; text-transform: uppercase;">Shipping Address:</h4>
      <p style="margin: 0; font-size: 13px; line-height: 1.5;">
        <strong>${addr.fullName}</strong> (${addr.mobileNumber})<br />
        ${addr.addressLine1}${addr.addressLine2 ? `, ${addr.addressLine2}` : ""}<br />
        ${addr.city}, ${addr.state} - ${addr.pinCode}
      </p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Track Order Status →</a>
    </div>
  `;
  return layout(`Order Confirmed #${order.orderNumber}`, content, store);
}

// 5. Payment Verified & Order Confirmed Email
export function paymentVerifiedEmailTemplate(order: OrderDataSummary, invoiceNumber?: string, store?: StoreKey) {
  const qs = storeQs(store);
  const addr = order.shippingAddressSnapshot;
  const itemsHtml = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding: 10px 8px; border-bottom: 1px solid #F4EFEA;">
          <strong style="color: #141416;">${item.productNameSnapshot}</strong><br />
          <span style="font-size: 11px; color: #787C87;">${item.colourSnapshot || ""} · Size: ${item.sizeSnapshot || "Std"}</span>
        </td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #F4EFEA; text-align: center; font-weight: bold; color: #141416;">${item.quantity}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #F4EFEA; text-align: right; font-weight: bold; color: #141416;">${formatINR(item.total)}</td>
      </tr>
    `
    )
    .join("");

  const content = `
    <div style="text-align: center; margin-bottom: 20px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; border-radius: 50%; background-color: #ECFDF5; color: #059669; font-size: 24px; font-weight: bold; margin-bottom: 8px;">✓</div>
      <h2 style="color: #141416; margin: 4px 0 0 0; font-size: 22px; font-weight: 800;">Payment Confirmed</h2>
      <p style="color: #787C87; font-size: 13px; margin: 4px 0 0 0;">Thank you, ${order.user.name}. Your order is officially confirmed!</p>
    </div>

    <!-- Transaction Summary Card -->
    <div class="card" style="background: #FAF8F5; border: 1px solid #E7DFD5; border-radius: 14px; padding: 18px;">
      <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #E7DFD5; padding-bottom: 10px; margin-bottom: 10px;">
        <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #787C87;">Order Reference:</span>
        <strong style="font-family: monospace; font-size: 13px; color: #141416;">${order.orderNumber}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 12px;">
        <span style="color: #787C87;">Amount Paid:</span>
        <strong style="color: #0C3B2E; font-size: 14px;">${formatINR(order.total)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 12px;">
        <span style="color: #787C87;">Payment Channel:</span>
        <span style="font-weight: 600; color: #141416;">${order.paymentMethod.replace(/_/g, " ")}</span>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 12px;">
        <span style="color: #787C87;">Tax Invoice:</span>
        <span style="font-mono; font-weight: 700; color: #C59B27;">${invoiceNumber || `INV-${order.orderNumber}`}</span>
      </div>
    </div>

    <!-- Items Table -->
    <h4 style="color: #141416; margin: 20px 0 8px 0; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Ordered Items</h4>
    <table class="table" style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
      <thead>
        <tr style="border-bottom: 1px solid #E7DFD5;">
          <th style="text-align: left; font-size: 11px; text-transform: uppercase; color: #787C87; padding: 8px;">Item Description</th>
          <th style="text-align: center; font-size: 11px; text-transform: uppercase; color: #787C87; padding: 8px;">Qty</th>
          <th style="text-align: right; font-size: 11px; text-transform: uppercase; color: #787C87; padding: 8px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <!-- Shipping Address -->
    ${addr ? `
    <div class="card" style="background: #FFFFFF; border: 1px solid #E7DFD5; border-radius: 12px; padding: 14px; margin-top: 16px;">
      <h4 style="margin: 0 0 4px 0; color: #787C87; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Delivery Address</h4>
      <p style="margin: 0; font-size: 12px; color: #141416; line-height: 1.5;">
        <strong>${addr.fullName}</strong> (${addr.mobileNumber})<br />
        ${addr.addressLine1}${addr.addressLine2 ? `, ${addr.addressLine2}` : ""}<br />
        ${addr.city}, ${addr.state} - ${addr.pinCode}
      </p>
    </div>` : ""}

    <!-- Action Buttons -->
    <div style="text-align: center; margin: 24px 0;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button" style="margin-right: 8px;">Track Order Status →</a>
      <a href="${BASE_URL}/api/invoices/${order.id}${qs}" style="display: inline-block; padding: 12px 24px; background-color: #FAF8F5; color: #141416; text-decoration: none; border-radius: 9999px; font-weight: 700; font-size: 12px; border: 1px solid #D9D0C5;">Download Tax Invoice (PDF) 📥</a>
    </div>
  `;
  return layout(`Payment Confirmed #${order.orderNumber}`, content, store);
}

// 6. Order Shipped Email
export function orderShippedEmailTemplate(order: OrderDataSummary, carrierName?: string | null, trackingNumber?: string | null, store?: StoreKey) {
  const qs = storeQs(store);
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Your Package has Shipped! 🚚</h2>
    <p>Hello ${order.user.name},</p>
    <p>Your order <strong>#${order.orderNumber}</strong> has been handed over to our courier partner.</p>

    <div class="card">
      <h3 style="color: #0F172A; margin-top: 0; font-size: 14px;">Tracking Information</h3>
      <p style="margin: 4px 0;"><strong>Carrier:</strong> ${carrierName || "Express Courier"}</p>
      <p style="margin: 4px 0;"><strong>AWB / Tracking Number:</strong> <span style="font-family: monospace; font-weight: bold;">${trackingNumber || "Pending Scan"}</span></p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Track Package →</a>
    </div>
  `;
  return layout(`Your Order #${order.orderNumber} Has Shipped`, content, store);
}

// 7. Order Delivered Email
export function orderDeliveredEmailTemplate(order: OrderDataSummary, store?: StoreKey) {
  const qs = storeQs(store);
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Package Delivered! 🎁</h2>
    <p>Hello ${order.user.name},</p>
    <p>Your order <strong>#${order.orderNumber}</strong> has been delivered. We hope you love your new pieces!</p>

    <div class="card">
      <h3 style="color: #0F172A; margin-top: 0; font-size: 14px;">How was your experience?</h3>
      <p style="margin: 4px 0;">Leave a quick review on the product page to help other shoppers.</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Write a Review →</a>
    </div>
  `;
  return layout(`Delivered: Order #${order.orderNumber}`, content, store);
}

// 8. Order Cancelled & Refund Initiated Email
export function orderCancelledEmailTemplate(order: OrderDataSummary, reason?: string | null, store?: StoreKey) {
  const qs = storeQs(store);
  const isPrepaid = order.paymentMethod.includes("ONLINE") || order.paymentMethod.includes("GATEWAY");

  const content = `
    <div style="text-align: center; margin-bottom: 20px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; border-radius: 50%; background-color: #FFF1F2; color: #E11D48; font-size: 22px; font-weight: bold; margin-bottom: 8px;">✕</div>
      <h2 style="color: #141416; margin: 4px 0 0 0; font-size: 22px; font-weight: 800;">Order Cancelled</h2>
      <p style="color: #787C87; font-size: 13px; margin: 4px 0 0 0;">Order #${order.orderNumber}</p>
    </div>

    <p style="font-size: 13px; color: #3A3D45;">Hello ${order.user.name}, your cancellation request has been processed successfully${reason ? ` (${reason})` : ""}. Reserved items have been returned to our inventory.</p>

    ${isPrepaid ? `
    <!-- Refund Breakdown Banner -->
    <div class="card" style="background: #FAF8F5; border: 1px solid #E7DFD5; border-radius: 14px; padding: 18px; margin: 20px 0;">
      <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #E7DFD5; padding-bottom: 10px; margin-bottom: 10px;">
        <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #787C87;">Refund Summary:</span>
        <strong style="color: #059669; font-size: 13px;">✓ 100% REFUND INITIATED</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 12px;">
        <span style="color: #787C87;">Refund Amount:</span>
        <strong style="color: #141416; font-size: 14px;">${formatINR(order.total)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 12px;">
        <span style="color: #787C87;">Destination:</span>
        <span style="font-weight: 600; color: #141416;">Original Payment Source (UPI / Card)</span>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 12px;">
        <span style="color: #787C87;">Estimated Timeline:</span>
        <span style="font-weight: 600; color: #0C3B2E;">Within 2–24h (UPI) or 3–5 days (Cards)</span>
      </div>
    </div>` : `
    <div class="card" style="background: #FAF8F5; border: 1px solid #E7DFD5; border-radius: 12px; padding: 14px;">
      <p style="margin: 0; font-size: 12px; color: #5A5E69;">No payment was collected for this Cash on Delivery order. You have not been charged any fee.</p>
    </div>`}

    <div style="text-align: center; margin: 24px 0;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Track Refund Live →</a>
    </div>

    <p style="font-size: 12px; color: #787C87; text-align: center;">Have a question about your refund? You can reply directly to this email or chat with our boutique concierge.</p>
  `;
  return layout(`Order #${order.orderNumber} Cancelled`, content, store);
}

// 9. Contact Us Inquiry Email
export function contactInquiryEmailTemplate(name: string, email: string, subject: string, message: string) {
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">New Customer Inquiry Received 📩</h2>
    <div class="card">
      <p style="margin: 4px 0;"><strong>From:</strong> ${name} (&lt;${email}&gt;)</p>
      <p style="margin: 4px 0;"><strong>Subject:</strong> ${subject}</p>
      <hr style="border: 0; border-top: 1px solid #E2E8F0; margin: 12px 0;" />
      <p style="margin: 0; font-size: 13px; line-height: 1.6; white-space: pre-wrap;">${message}</p>
    </div>
  `;
  return layout(`Inquiry: ${subject}`, content);
}

// 10. Login Security Alert Email
export function loginAlertEmailTemplate(name: string, identifier: string, timestamp: string, userAgent?: string | null) {
  const content = `
    <h2 style="color: #141416; margin-top: 0;">Account Login Notice 🔐</h2>
    <p>Hello ${name},</p>
    <p>Your JYOMERA account was recently accessed with a successful login.</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Account:</strong> ${identifier}</p>
      <p style="margin: 4px 0;"><strong>Timestamp:</strong> ${timestamp}</p>
      ${userAgent ? `<p style="margin: 4px 0; font-size: 12px; color: #787C87;"><strong>Device / Browser:</strong> ${userAgent}</p>` : ""}
    </div>

    <p style="font-size: 12px; color: #787C87;">If this was you, no action is required. If you did not initiate this login, please reset your password immediately.</p>

    <div style="text-align: center;">
      <a href="${BASE_URL}/forgot-password" class="button">Security &amp; Password Reset →</a>
    </div>
  `;
  return layout("Security Notice: Successful Account Login", content);
}

// 11. Failed Login Attempt Security Warning
export function failedLoginAlertEmailTemplate(name: string, identifier: string, timestamp: string, userAgent?: string | null) {
  const content = `
    <h2 style="color: #DC2626; margin-top: 0;">⚠️ Security Warning: Unsuccessful Login Attempt</h2>
    <p>Hello ${name},</p>
    <p>We detected an unsuccessful attempt to log into your JYOMERA account with an incorrect password.</p>

    <div class="card" style="border-left: 4px solid #DC2626;">
      <p style="margin: 4px 0;"><strong>Account:</strong> ${identifier}</p>
      <p style="margin: 4px 0;"><strong>Attempt Time:</strong> ${timestamp}</p>
      ${userAgent ? `<p style="margin: 4px 0; font-size: 12px; color: #787C87;"><strong>Device / Browser:</strong> ${userAgent}</p>` : ""}
    </div>

    <p style="font-size: 13px; color: #3A3D45;"><strong>Was this you?</strong> If you forgot your password, you can reset it securely using the link below.</p>
    <p style="font-size: 13px; color: #DC2626;"><strong>Wasn't you?</strong> Someone may be attempting to guess your password. We recommend resetting your password immediately to protect your account.</p>

    <div style="text-align: center;">
      <a href="${BASE_URL}/forgot-password" class="button">Reset Your Password Immediately →</a>
    </div>
  `;
  return layout("⚠️ Security Warning: Failed Login Attempt Detected", content);
}

// 12. Account Profile Updated
export function profileUpdatedEmailTemplate(name: string, email: string, changesSummary: string) {
  const content = `
    <h2 style="color: #141416; margin-top: 0;">Account Information Updated 👤</h2>
    <p>Hello ${name},</p>
    <p>Your JYOMERA profile information was recently modified.</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Changes:</strong> ${changesSummary}</p>
      <p style="margin: 4px 0;"><strong>Timestamp:</strong> ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
    </div>

    <p style="font-size: 12px; color: #787C87;">If you made this change, you can safely ignore this email. If you did not make this change, please contact support immediately.</p>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/profile" class="button">Review Account Profile →</a>
    </div>
  `;
  return layout("Notice: Account Profile Updated", content);
}

// 13. Admin Access Attempt Security Alert
export function adminAccessAttemptAlertEmailTemplate(attemptEmail: string, timestamp: string, userAgent?: string | null) {
  const content = `
    <h2 style="color: #DC2626; margin-top: 0;">🚨 Admin Console: Unauthorized Access Attempt</h2>
    <p>A non-administrator or unrecognized user attempted to log into the JYOMERA Admin Console.</p>

    <div class="card" style="border-left: 4px solid #DC2626;">
      <p style="margin: 4px 0;"><strong>Attempted Identifier:</strong> ${attemptEmail}</p>
      <p style="margin: 4px 0;"><strong>Timestamp:</strong> ${timestamp}</p>
      ${userAgent ? `<p style="margin: 4px 0; font-size: 12px; color: #787C87;"><strong>Client Device:</strong> ${userAgent}</p>` : ""}
    </div>

    <p style="font-size: 12px; color: #787C87;">The login was blocked and rejected by the server.</p>

    <div style="text-align: center;">
      <a href="${BASE_URL}/admin/customers" class="button">Open Admin Management →</a>
    </div>
  `;
  return layout("🚨 Security Alert: Unauthorized Admin Login Attempt", content);
}

// 14. Customer Account Deletion / Deactivation Confirmation
export function accountDeletedEmailTemplate(name: string, email: string) {
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Account Deletion Confirmation</h2>
    <p>Hello ${name},</p>
    <p>This email confirms that your JYOMERA account associated with <strong>${email}</strong> has been deleted / closed as requested.</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Account:</strong> ${email}</p>
      <p style="margin: 4px 0;"><strong>Processed On:</strong> ${timestamp}</p>
      <p style="margin: 4px 0; font-size: 12px; color: #787C87;">All active sessions, shopping carts, and saved payment tokens have been completely purged from our database.</p>
    </div>

    <p style="font-size: 13px;">If you ever wish to return, you are always welcome to create a fresh account anytime.</p>

    <div style="text-align: center; margin-top: 24px;">
      <a href="${BASE_URL}" class="button">Visit JYOMERA Boutique →</a>
    </div>
  `;
  return layout("Your JYOMERA Account Has Been Deleted", content);
}

// 15. Custom Admin Reachout Email for Orders
export function orderReachoutEmailTemplate(params: {
  customerName: string;
  orderNumber: string;
  subject: string;
  message: string;
  orderStatus?: string;
  paymentStatus?: string;
  totalAmount?: number;
  items?: Array<{ name: string; quantity: number; size?: string; price?: number }>;
  actionUrl?: string;
  actionText?: string;
  storeName?: string;
}) {
  const {
    customerName,
    orderNumber,
    subject,
    message,
    orderStatus,
    paymentStatus,
    totalAmount,
    items = [],
    actionUrl,
    actionText = "View Order Details →",
    storeName = "JYOMERA Atelier",
  } = params;

  const targetUrl = actionUrl || `${BASE_URL}/account/orders/${orderNumber}`;

  // Format message paragraphs cleanly
  const formattedMessage = message
    .split("\n\n")
    .map((paragraph) => `<p style="margin: 0 0 14px 0; line-height: 1.6;">${paragraph.replace(/\n/g, "<br/>")}</p>`)
    .join("");

  const content = `
    <div style="border-bottom: 2px solid #E7DFD5; padding-bottom: 16px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
        <span class="badge">✦ Order #${orderNumber}</span>
        ${orderStatus ? `<span style="font-size: 11px; font-weight: bold; color: #787C87; text-transform: uppercase;">Status: <strong>${orderStatus}</strong></span>` : ""}
      </div>
      <h2 style="color: #141416; font-size: 20px; font-weight: 800; margin: 12px 0 4px 0;">${subject}</h2>
      <p style="font-size: 13px; color: #787C87; margin: 0;">Message from ${storeName} Concierge Team</p>
    </div>

    <div style="font-size: 14px; color: #3A3D45; margin-bottom: 24px;">
      <p style="margin-bottom: 16px;">Dear <strong>${customerName}</strong>,</p>
      ${formattedMessage}
    </div>

    ${
      items.length > 0
        ? `
      <div class="card" style="margin: 20px 0;">
        <h4 style="margin: 0 0 10px 0; color: #141416; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">📦 Order Summary (${orderNumber})</h4>
        <table class="table" style="margin: 0;">
          <thead>
            <tr>
              <th>Item</th>
              <th style="text-align: center;">Qty</th>
              ${items[0]?.price ? '<th style="text-align: right;">Amount</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (item) => `
              <tr>
                <td><strong>${item.name}</strong>${item.size ? ` <span style="font-size: 11px; color: #787C87;">(${item.size})</span>` : ""}</td>
                <td style="text-align: center;">${item.quantity}</td>
                ${item.price ? `<td style="text-align: right; font-family: monospace;">${formatINR(item.price * item.quantity)}</td>` : ""}
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
        ${
          totalAmount
            ? `
          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #E7DFD5; padding-top: 12px; margin-top: 12px;">
            <span style="font-size: 12px; font-weight: bold; color: #787C87;">Total Order Value:</span>
            <span style="font-size: 16px; font-weight: 900; color: #141416; font-family: monospace;">${formatINR(totalAmount)}</span>
          </div>
        `
            : ""
        }
      </div>
    `
        : ""
    }

    <div style="text-align: center; margin: 28px 0 20px 0;">
      <a href="${targetUrl}" class="button">${actionText}</a>
    </div>

    <div style="background-color: #FAF8F5; border-radius: 12px; padding: 14px 18px; border: 1px dashed #C59B27; margin-top: 24px; font-size: 12px; color: #555861;">
      <strong>Need urgent help?</strong> Reply directly to this email or reach our WhatsApp Concierge desk anytime. We are dedicated to providing you with an exquisite shopping experience.
    </div>
  `;

  return layout(`${subject} | JYOMERA`, content);
}

// 16. Admin Login Two-Factor OTP Verification Email
export function adminLoginOtpEmailTemplate(
  name: string,
  otpCode: string,
  expiryMinutes: number,
  timestamp: string,
  userAgent?: string | null
) {
  const safeUa = userAgent ? userAgent.replace(/</g, "&lt;").replace(/>/g, "&gt;").slice(0, 120) : "Unknown Browser";
  const content = `
    <div style="text-align: center; margin-bottom: 16px;">
      <span class="badge">🔐 Admin Two-Factor Verification</span>
      <h2 style="color: #141416; margin: 12px 0 4px 0;">Verify Your Admin Login</h2>
      <p style="color: #787C87; font-size: 13px; margin: 0;">Hello ${name}, enter this one-time passcode to unlock the Admin Console.</p>
    </div>

    <div class="code-box">
      ${otpCode}
    </div>

    <div class="card">
      <p style="margin: 4px 0; font-size: 13px;"><strong>Expires in:</strong> ${expiryMinutes} minutes</p>
      <p style="margin: 4px 0; font-size: 13px;"><strong>Time (IST):</strong> ${timestamp}</p>
      <p style="margin: 4px 0; font-size: 12px; color: #787C87;"><strong>Device / Browser:</strong> ${safeUa}</p>
    </div>

    <p style="font-size: 12px; color: #B91C1C; background: #FEF2F2; border: 1px solid #FECACA; padding: 12px; border-radius: 10px;">
      <strong>Security Notice:</strong> Never share this verification code with anyone. If you did not attempt to sign in to JYOMERA Admin, change your password immediately.
    </p>
  `;
  return layout("Admin Login OTP Verification (JYOMERA)", content);
}

// 17. Payment Pending / Complete Your Order Email
export function orderPendingPaymentEmailTemplate(order: OrderDataSummary, store?: StoreKey) {
  const qs = storeQs(store);
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Order Reserved — Complete Payment 💳</h2>
    <p>Hello ${order.user.name},</p>
    <p>Your order <strong>#${order.orderNumber}</strong> totaling <strong>${formatINR(order.total)}</strong> has been reserved for you.</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Order Number:</strong> #${order.orderNumber}</p>
      <p style="margin: 4px 0;"><strong>Payable Total:</strong> ${formatINR(order.total)}</p>
      <p style="margin: 4px 0;"><strong>House:</strong> ${store === "jewellery" ? "Imperial Jewellery Maison" : "Garments Couture Boutique"}</p>
    </div>

    <p style="font-size: 13px;">If you haven&apos;t completed the payment yet, click below to finish seamlessly via UPI, Card, NetBanking, or Cash on Delivery.</p>

    <div style="text-align: center;">
      <a href="${BASE_URL}/checkout/${order.id}/payment${qs}" class="button">Complete Payment →</a>
    </div>
  `;
  return layout(`Complete Payment for Order #${order.orderNumber}`, content, store);
}

// 18. Payment Proof Received Confirmation Email (Customer)
export function paymentProofCustomerEmailTemplate(order: OrderDataSummary, utr?: string | null, store?: StoreKey) {
  const qs = storeQs(store);
  const content = `
    <h2 style="color: #0F172A; margin-top: 0;">Payment Proof Received ⏳</h2>
    <p>Hello ${order.user.name},</p>
    <p>We have received your payment confirmation for Order <strong>#${order.orderNumber}</strong> (${formatINR(order.total)}).</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Order Reference:</strong> #${order.orderNumber}</p>
      <p style="margin: 4px 0;"><strong>Reference / UTR:</strong> ${utr || "Screenshot Uploaded"}</p>
      <p style="margin: 4px 0;"><strong>Status:</strong> Under Verification (typically verified within 15–30 minutes)</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Check Order Status →</a>
    </div>
  `;
  return layout(`Payment Proof Received #${order.orderNumber}`, content, store);
}

// 19. Payment Verification Rejected Email
export function paymentRejectedEmailTemplate(order: OrderDataSummary, reason?: string | null, store?: StoreKey) {
  const qs = storeQs(store);
  const content = `
    <h2 style="color: #DC2626; margin-top: 0;">Action Required: Payment Verification Issue</h2>
    <p>Hello ${order.user.name},</p>
    <p>We could not verify the payment proof submitted for Order <strong>#${order.orderNumber}</strong> (${formatINR(order.total)}).</p>

    <div class="card" style="border-left: 4px solid #DC2626;">
      <p style="margin: 4px 0;"><strong>Reason:</strong> ${reason || "Payment screenshot or UTR reference did not match our records."}</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/checkout/${order.id}/payment${qs}" class="button">Re-Submit Payment Proof →</a>
    </div>
  `;
  return layout(`Action Required: Order #${order.orderNumber} Payment`, content, store);
}

// 20. Order Progress Milestone Email (Processing, Packed, Out for Delivery)
export function orderProgressEmailTemplate(
  order: OrderDataSummary,
  statusLabel: string,
  statusDescription: string,
  store?: StoreKey
) {
  const qs = storeQs(store);
  const content = `
    <div style="margin-bottom: 12px;">
      <span class="badge">✦ Order Update · ${statusLabel}</span>
    </div>
    <h2 style="color: #0F172A; margin-top: 0;">Order #${order.orderNumber}: ${statusLabel}</h2>
    <p>Hello ${order.user.name},</p>
    <p>${statusDescription}</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Order Number:</strong> #${order.orderNumber}</p>
      <p style="margin: 4px 0;"><strong>Order Value:</strong> ${formatINR(order.total)}</p>
      <p style="margin: 4px 0;"><strong>Current Stage:</strong> ${statusLabel}</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Track Live Order Progress →</a>
    </div>
  `;
  return layout(`Order #${order.orderNumber} — ${statusLabel}`, content, store);
}

// 21. Dedicated Refund Confirmation Email
export function refundProcessedEmailTemplate(
  order: { id: string; orderNumber: string; total: number | string; user: { name: string } },
  refundInfo: {
    refundAmount: number | string;
    refundStatus?: string | null;
    refundId?: string | null;
    refundArn?: string | null;
    reason?: string | null;
  },
  store?: StoreKey
) {
  const qs = storeQs(store);
  const isCompleted = refundInfo.refundStatus === "PROCESSED";
  const content = `
    <div style="text-align: center; margin-bottom: 18px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; border-radius: 50%; background-color: #ECFDF5; color: #059669; font-size: 22px; font-weight: bold;">₹</div>
      <h2 style="color: #141416; margin: 8px 0 0 0; font-size: 21px; font-weight: 800;">
        ${isCompleted ? "Refund Completed" : "Refund Initiated"}
      </h2>
      <p style="color: #787C87; font-size: 13px; margin: 4px 0 0 0;">Order #${order.orderNumber}</p>
    </div>

    <p>Hello ${order.user.name},</p>
    <p>Your refund for Order <strong>#${order.orderNumber}</strong> has been ${isCompleted ? "successfully processed" : "initiated"} back to your original payment source.</p>

    <div class="card">
      <p style="margin: 4px 0;"><strong>Refund Amount:</strong> ${formatINR(refundInfo.refundAmount)}</p>
      <p style="margin: 4px 0;"><strong>Status:</strong> ${isCompleted ? "Processed" : refundInfo.refundStatus || "Initiated"}</p>
      ${refundInfo.refundId ? `<p style="margin: 4px 0;"><strong>Refund Reference:</strong> <span style="font-family: monospace;">${refundInfo.refundId}</span></p>` : ""}
      ${refundInfo.refundArn ? `<p style="margin: 4px 0;"><strong>Bank RRN / ARN:</strong> <span style="font-family: monospace;">${refundInfo.refundArn}</span></p>` : ""}
      ${refundInfo.reason ? `<p style="margin: 4px 0;"><strong>Note:</strong> ${refundInfo.reason}</p>` : ""}
      <p style="margin: 8px 0 0 0; font-size: 12px; color: #787C87;">Bank settlements typically credit within 2–24 hours for UPI or 3–5 business days for Cards/NetBanking.</p>
    </div>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">View Refund Details →</a>
    </div>
  `;
  return layout(`Refund ${isCompleted ? "Completed" : "Initiated"} #${order.orderNumber}`, content, store);
}

// 22. Admin Order Rejection with Apology & Automatic Refund Credit Timeline
export function orderRejectedEmailTemplate(
  order: { id: string; orderNumber: string; total: number | string; paymentMethod?: string | null; user: { name: string } },
  info: {
    reason: string;
    apologyNote: string;
    isPrepaid: boolean;
    refundAmount: number | string;
    refundStatus?: string | null;
    refundId?: string | null;
    refundArn?: string | null;
    creditTimeline: string;
  },
  store?: StoreKey
) {
  const qs = storeQs(store);
  const isSettled = info.refundStatus === "PROCESSED";
  const content = `
    <div style="margin-bottom: 14px;">
      <span class="badge">Order Notice · No Fulfillment</span>
    </div>
    <h2 style="color: #141416; margin-top: 0;">Sincere Apologies Regarding Order #${order.orderNumber}</h2>
    <p>Dear ${order.user.name},</p>
    <p>We regret to inform you that our ${store === "jewellery" ? "Imperial Jewellery Maison" : "Garments Boutique"} operations team is unable to fulfill Order <strong>#${order.orderNumber}</strong>.</p>

    <div class="card" style="border-left: 4px solid #DC2626;">
      <p style="margin: 0 0 8px 0;"><strong>Reason:</strong> ${info.reason}</p>
      <p style="margin: 0; color: #3A3D45;"><strong>Message from JYOMERA Care:</strong><br/>${info.apologyNote.replace(/\n/g, "<br/>")}</p>
    </div>

    ${
      info.isPrepaid
        ? `
      <div class="card" style="border-left: 4px solid #059669;">
        <h3 style="margin: 0 0 10px 0; font-size: 14px; color: #065F46;">Automatic Refund &amp; Settlement Details</h3>
        <p style="margin: 4px 0;"><strong>Refund Amount:</strong> ${formatINR(info.refundAmount)} (100% Full Refund)</p>
        <p style="margin: 4px 0;"><strong>Refund Status:</strong> ${isSettled ? "Processed &amp; Settled" : info.refundStatus || "Initiated Automatically"}</p>
        ${info.refundId ? `<p style="margin: 4px 0;"><strong>Refund Reference ID:</strong> <span style="font-family: monospace;">${info.refundId}</span></p>` : ""}
        ${info.refundArn ? `<p style="margin: 4px 0;"><strong>Bank Reference (RRN / ARN):</strong> <span style="font-family: monospace;">${info.refundArn}</span></p>` : ""}
        <p style="margin: 8px 0 0 0;"><strong>Expected Bank Credit Timeline:</strong> ${info.creditTimeline}</p>
      </div>
    `
        : `
      <div class="card">
        <p style="margin: 0;"><strong>Payment Status:</strong> No online payment was captured for this order (₹0 deducted), and any order hold has been closed.</p>
      </div>
    `
    }

    <p style="font-size: 13px; color: #787C87;">Your order has been closed with no dispatch scheduled. We sincerely value your trust and hope to serve you better on your next visit.</p>

    <div style="text-align: center;">
      <a href="${BASE_URL}/account/orders/${order.id}${qs}" class="button">Track Refund &amp; Order Timeline →</a>
    </div>
  `;
  return layout(`Order #${order.orderNumber} Update & Refund Notice`, content, store);
}



