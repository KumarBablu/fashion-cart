import nodemailer from "nodemailer";
import { getDb, prisma } from "@/lib/db";
import { getAdminPortalPath } from "@/lib/auth/admin-portal";
import {
  welcomeEmailTemplate,
  passwordResetEmailTemplate,
  passwordChangedEmailTemplate,
  orderPlacedEmailTemplate,
  paymentVerifiedEmailTemplate,
  orderShippedEmailTemplate,
  orderDeliveredEmailTemplate,
  orderCancelledEmailTemplate,
  contactInquiryEmailTemplate,
  loginAlertEmailTemplate,
  failedLoginAlertEmailTemplate,
  profileUpdatedEmailTemplate,
  adminAccessAttemptAlertEmailTemplate,
  accountDeletedEmailTemplate,
  orderReachoutEmailTemplate,
  adminLoginOtpEmailTemplate,
  orderPendingPaymentEmailTemplate,
  paymentProofCustomerEmailTemplate,
  paymentRejectedEmailTemplate,
  orderProgressEmailTemplate,
  refundProcessedEmailTemplate,
  orderRejectedEmailTemplate,
} from "./templates";

export type EmailStoreKey = "garments" | "jewellery";

type SendEmailOptions = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  templateName: string;
  store?: EmailStoreKey;
  attachments?: { filename: string; content?: Buffer | string; path?: string; contentType?: string }[];
  metadata?: Record<string, unknown>;
};

function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null) ||
    "https://jyomera.vercel.app"
  ).replace(/\/+$/, "");
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const cleanLabel = label.replace(/<[^>]+>/g, "").trim();
      return cleanLabel && cleanLabel !== href ? `${cleanLabel} (${href})` : href;
    })
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(td|th)>/gi, " | ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&copy;/gi, "©")
    .split("\n")
    .map((line) => line.replace(/[ \t]{2,}/g, " ").trim())
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n")
    .trim();
}

/**
 * Gets or creates the nodemailer transport based on store database settings or environment variables.
 */
async function getEmailTransport(store: EmailStoreKey = "garments") {
  let settings = await getDb(store).emailSettings.findFirst().catch(() => null);
  if (!settings && store !== "garments") {
    settings = await prisma.emailSettings.findFirst().catch(() => null);
  }

  const host = settings?.smtpHost || process.env.SMTP_HOST || "smtp.gmail.com";
  const port =
    settings?.smtpPort || (process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465);
  const user = settings?.smtpUser || process.env.SMTP_USER || "jyomera.support@gmail.com";
  const rawPass = settings?.smtpPassword || process.env.SMTP_PASS;
  const pass = rawPass ? rawPass.replace(/\s+/g, "") : undefined;
  const secure = settings?.smtpSecure ?? port === 465;
  const configuredFromEmail = settings?.fromEmail || user || "jyomera.support@gmail.com";
  // Keep From/Envelope aligned with SMTP auth user on Gmail so SPF/DKIM alignment always passes
  const isGmailHost = host.toLowerCase().includes("gmail.com");
  const fromEmail = isGmailHost ? user : configuredFromEmail;
  const fromName = settings?.fromName || process.env.FROM_NAME || "JYOMERA";

  const isConfigured = !!(host && user && pass);

  if (isConfigured) {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 7000,
    });
    return {
      transporter,
      from: `"${fromName}" <${fromEmail}>`,
      replyTo: configuredFromEmail,
      envelopeFrom: user,
      isConfigured: true,
    };
  }

  return {
    transporter: null,
    from: `"${fromName}" <${fromEmail}>`,
    replyTo: configuredFromEmail,
    envelopeFrom: user,
    isConfigured: false,
  };
}

/**
 * Primary dispatch function: sends email via SMTP and logs reliably into the respective store DB.
 */
export async function sendEmail(
  opts: SendEmailOptions
): Promise<{ success: boolean; simulated: boolean; error?: string }> {
  const targetStore: EmailStoreKey = opts.store === "jewellery" ? "jewellery" : "garments";
  const logDb = getDb(targetStore);
  const logMetadata = opts.metadata
    ? JSON.parse(JSON.stringify({ store: targetStore, ...opts.metadata }))
    : { store: targetStore };
  const plainText = opts.text || htmlToPlainText(opts.html);

  try {
    const { transporter, from, replyTo, envelopeFrom, isConfigured } = await getEmailTransport(targetStore);

    if (isConfigured && transporter) {
      const sendPromise = transporter.sendMail({
        from,
        replyTo,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: plainText,
        envelope: {
          from: envelopeFrom,
          to: opts.to,
        },
        headers: {
          "Auto-Submitted": "auto-generated",
          "X-Entity-Ref-ID": `jyomera-${targetStore}-${opts.templateName}-${Date.now()}`,
        },
        attachments: opts.attachments,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Email dispatch timed out after 7s")), 7000)
      );

      await Promise.race([sendPromise, timeoutPromise]);

      await logDb.emailLog
        .create({
          data: {
            recipient: opts.to,
            subject: opts.subject,
            template: opts.templateName,
            status: "SENT",
            metadata: logMetadata,
          },
        })
        .catch(() => null);

      console.log(
        `[EMAIL SENT][${targetStore}] To: ${opts.to} | Subject: ${opts.subject} [${opts.templateName}]`
      );
      return { success: true, simulated: false };
    }

    console.log(`\n======================================================`);
    console.log(`[SIMULATED EMAIL DISPATCHED][${targetStore}]`);
    console.log(`To: ${opts.to}`);
    console.log(`From: ${from}`);
    console.log(`Subject: ${opts.subject}`);
    console.log(`Template: ${opts.templateName}`);
    console.log(`======================================================\n`);

    await logDb.emailLog
      .create({
        data: {
          recipient: opts.to,
          subject: opts.subject,
          template: opts.templateName,
          status: "SIMULATED",
          metadata: logMetadata,
        },
      })
      .catch(() => null);

    return { success: true, simulated: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to send email";
    console.error(`[EMAIL ERROR][${targetStore}] Failed sending to ${opts.to}:`, errorMsg);

    await logDb.emailLog
      .create({
        data: {
          recipient: opts.to,
          subject: opts.subject,
          template: opts.templateName,
          status: "FAILED",
          error: errorMsg,
          metadata: logMetadata,
        },
      })
      .catch(() => null);

    return { success: false, simulated: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// Transactional Helper Handlers
// -------------------------------------------------------------

export async function sendWelcomeEmail(
  user: { name: string; email: string },
  store?: EmailStoreKey
) {
  const html = welcomeEmailTemplate(user.name, store);
  return sendEmail({
    to: user.email,
    subject: "Welcome to JYOMERA — Your Account Is Ready",
    html,
    templateName: "WELCOME",
    store,
    metadata: { customerName: user.name },
  });
}

export async function sendPasswordResetEmail(
  user: { name: string; email: string },
  resetUrl: string,
  recoveryCode: string
) {
  const html = passwordResetEmailTemplate(user.name, resetUrl, recoveryCode);
  return sendEmail({
    to: user.email,
    subject: "Reset Your JYOMERA Password (Recovery Link)",
    html,
    templateName: "PASSWORD_RESET",
    metadata: { recoveryCode },
  });
}

export async function sendPasswordChangedEmail(user: { name: string; email: string }) {
  const html = passwordChangedEmailTemplate(user.name);
  return sendEmail({
    to: user.email,
    subject: "Security Notification: Password Changed Successfully",
    html,
    templateName: "PASSWORD_CHANGED",
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendOrderPlacedEmail(order: any, store: EmailStoreKey = "garments") {
  const html = orderPlacedEmailTemplate(order, store);

  const customerResult = await sendEmail({
    to: order.user.email,
    subject: `Order Confirmed: #${order.orderNumber} (JYOMERA ${store === "jewellery" ? "Jewellery" : "Garments"})`,
    html,
    templateName: "ORDER_PLACED",
    store,
    metadata: { orderId: order.id, orderNumber: order.orderNumber, total: order.total },
  });

  const settings = await getDb(store).emailSettings.findFirst().catch(() => null);
  const adminEmail =
    settings?.notifyAdminEmail || process.env.ADMIN_NOTIFY_EMAIL || "bablusoni2825@gmail.com";
  const adminBaseUrl = getAppBaseUrl();

  if (adminEmail && adminEmail !== order.user.email) {
    await sendEmail({
      to: adminEmail,
      subject: `[JYOMERA ${store === "jewellery" ? "Jewellery" : "Garments"}] New Order #${order.orderNumber} (₹${Number(order.total).toLocaleString("en-IN")})`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
          <h2 style="color: #0C3B2E;">🛍️ New ${store === "jewellery" ? "Jewellery" : "Garments"} Order Received!</h2>
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Customer Name:</strong> ${order.user.name} (${order.user.email})</p>
          <p><strong>Total Value:</strong> ₹${Number(order.total).toLocaleString("en-IN")}</p>
          <p><strong>Payment Method:</strong> ${order.paymentMethod}</p>
          <p style="margin-top: 20px;">
            <a href="${adminBaseUrl}/${getAdminPortalPath()}/orders/${order.id}?store=${store}" style="background-color: #0C3B2E; color: white; padding: 10px 20px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              View Order in Admin Dashboard →
            </a>
          </p>
        </div>
      `,
      templateName: "ADMIN_NEW_ORDER_ALERT",
      store,
      metadata: { orderId: order.id },
    }).catch(() => null);
  }

  return customerResult;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendPaymentPendingEmail(order: any, store: EmailStoreKey = "garments") {
  const html = orderPendingPaymentEmailTemplate(order, store);
  return sendEmail({
    to: order.user.email,
    subject: `Order Reserved #${order.orderNumber} — Complete Your Payment (JYOMERA)`,
    html,
    templateName: "PAYMENT_PENDING",
    store,
    metadata: { orderId: order.id, orderNumber: order.orderNumber, total: order.total },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendPaymentProofSubmittedAdminAlert(
  order: any,
  utrNumber?: string | null,
  store: EmailStoreKey = "garments"
) {
  const settings = await getDb(store).emailSettings.findFirst().catch(() => null);
  const adminEmail =
    settings?.notifyAdminEmail || process.env.ADMIN_NOTIFY_EMAIL || "bablusoni2825@gmail.com";
  const adminBaseUrl = getAppBaseUrl();

  if (adminEmail) {
    await sendEmail({
      to: adminEmail,
      subject: `[JYOMERA ${store === "jewellery" ? "Jewellery" : "Garments"}] Payment Proof: #${order.orderNumber} (${utrNumber || "Proof"})`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
          <h2 style="color: #0C3B2E;">💳 Payment Proof Uploaded (${store === "jewellery" ? "Jewellery" : "Garments"})</h2>
          <p>A customer has uploaded their payment proof for verification.</p>
          <p><strong>Order:</strong> #${order.orderNumber}</p>
          <p><strong>Customer:</strong> ${order.user?.name || "Customer"}</p>
          <p><strong>UTR / Transaction ID:</strong> <span style="font-family: monospace; font-weight: bold;">${utrNumber || "N/A"}</span></p>
          <p style="margin-top: 20px;">
            <a href="${adminBaseUrl}/${getAdminPortalPath()}/payments?store=${store}" style="background-color: #FFBA00; color: #0C3B2E; padding: 10px 20px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Open Payment Verification Desk →
            </a>
          </p>
        </div>
      `,
      templateName: "ADMIN_PAYMENT_PROOF_ALERT",
      store,
      metadata: { orderId: order.id, utr: utrNumber },
    }).catch(() => null);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendPaymentProofReceivedCustomerEmail(
  order: any,
  utrNumber?: string | null,
  store: EmailStoreKey = "garments"
) {
  if (!order?.user?.email) return { success: false, simulated: false };
  const html = paymentProofCustomerEmailTemplate(order, utrNumber, store);
  return sendEmail({
    to: order.user.email,
    subject: `Payment Proof Received for Order #${order.orderNumber} (JYOMERA)`,
    html,
    templateName: "PAYMENT_PROOF_RECEIVED",
    store,
    metadata: { orderId: order.id, utr: utrNumber },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendPaymentVerifiedEmail(
  order: any,
  invoiceBuffer?: Buffer,
  invoiceFilename?: string,
  store: EmailStoreKey = "garments"
) {
  const html = paymentVerifiedEmailTemplate(order, undefined, store);
  const attachments = invoiceBuffer
    ? [
        {
          filename: invoiceFilename || `Invoice-${order.orderNumber}.pdf`,
          content: invoiceBuffer,
          contentType: "application/pdf",
        },
      ]
    : undefined;

  return sendEmail({
    to: order.user.email,
    subject: `Payment Verified: Order #${order.orderNumber} Confirmed (JYOMERA)`,
    html,
    templateName: "PAYMENT_VERIFIED",
    store,
    attachments,
    metadata: { orderId: order.id, orderNumber: order.orderNumber },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendPaymentRejectedEmail(
  order: any,
  reason?: string | null,
  store: EmailStoreKey = "garments"
) {
  if (!order?.user?.email) return { success: false, simulated: false };
  const html = paymentRejectedEmailTemplate(order, reason, store);
  return sendEmail({
    to: order.user.email,
    subject: `Action Required: Payment Verification Issue for Order #${order.orderNumber}`,
    html,
    templateName: "PAYMENT_REJECTED",
    store,
    metadata: { orderId: order.id, reason },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendOrderProgressEmail(
  order: any,
  statusLabel: string,
  statusDescription: string,
  store: EmailStoreKey = "garments"
) {
  if (!order?.user?.email) return { success: false, simulated: false };
  const html = orderProgressEmailTemplate(order, statusLabel, statusDescription, store);
  return sendEmail({
    to: order.user.email,
    subject: `Order #${order.orderNumber} Update: ${statusLabel} (JYOMERA)`,
    html,
    templateName: "ORDER_PROGRESS",
    store,
    metadata: { orderId: order.id, statusLabel },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendOrderShippedEmail(order: any, store: EmailStoreKey = "garments") {
  const html = orderShippedEmailTemplate(order, order.carrierName, order.trackingNumber, store);
  return sendEmail({
    to: order.user.email,
    subject: `Order #${order.orderNumber} Dispatched (JYOMERA)`,
    html,
    templateName: "ORDER_SHIPPED",
    store,
    metadata: {
      orderId: order.id,
      trackingNumber: order.trackingNumber,
      carrierName: order.carrierName,
    },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendOrderDeliveredEmail(order: any, store: EmailStoreKey = "garments") {
  const html = orderDeliveredEmailTemplate(order, store);
  return sendEmail({
    to: order.user.email,
    subject: `Delivered: Order #${order.orderNumber} (JYOMERA)`,
    html,
    templateName: "ORDER_DELIVERED",
    store,
    metadata: { orderId: order.id, orderNumber: order.orderNumber },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendOrderCancelledEmail(
  order: any,
  reason?: string | null,
  store: EmailStoreKey = "garments"
) {
  const html = orderCancelledEmailTemplate(order, reason, store);
  return sendEmail({
    to: order.user.email,
    subject: `Order #${order.orderNumber} has been Cancelled`,
    html,
    templateName: "ORDER_CANCELLED",
    store,
    metadata: { orderId: order.id, reason },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendRefundProcessedEmail(
  order: any,
  refundInfo: {
    refundAmount: number | string;
    refundStatus?: string | null;
    refundId?: string | null;
    refundArn?: string | null;
    reason?: string | null;
  },
  store: EmailStoreKey = "garments"
) {
  if (!order?.user?.email) return { success: false, simulated: false };
  const html = refundProcessedEmailTemplate(order, refundInfo, store);
  const isCompleted = refundInfo.refundStatus === "PROCESSED";
  return sendEmail({
    to: order.user.email,
    subject: `Refund ${isCompleted ? "Completed" : "Initiated"}: Order #${order.orderNumber} (JYOMERA)`,
    html,
    templateName: "REFUND_PROCESSED",
    store,
    metadata: {
      orderId: order.id,
      refundId: refundInfo.refundId,
      refundAmount: refundInfo.refundAmount,
      refundStatus: refundInfo.refundStatus,
    },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sendOrderRejectedEmail(
  order: any,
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
  store: EmailStoreKey = "garments"
) {
  if (!order?.user?.email) return { success: false, simulated: false };
  const html = orderRejectedEmailTemplate(order, info, store);
  return sendEmail({
    to: order.user.email,
    subject: `Order #${order.orderNumber} Update & Refund Notice (JYOMERA)`,
    html,
    templateName: "ORDER_REJECTED",
    store,
    metadata: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      reason: info.reason,
      isPrepaid: info.isPrepaid,
      refundId: info.refundId,
      refundStatus: info.refundStatus,
      refundAmount: info.refundAmount,
    },
  });
}

export async function sendContactInquiryEmail(
  name: string,
  email: string,
  subject: string,
  message: string
) {
  const settings = await prisma.emailSettings.findFirst().catch(() => null);
  const notifyEmail =
    settings?.notifyAdminEmail || process.env.ADMIN_NOTIFY_EMAIL || "jyomera.support@gmail.com";

  const html = contactInquiryEmailTemplate(name, email, subject, message);
  return sendEmail({
    to: notifyEmail,
    subject: `[Contact Form] ${subject} - ${name}`,
    html,
    templateName: "CONTACT_INQUIRY",
    metadata: { customerName: name, customerEmail: email },
  });
}

export async function sendLoginAlertEmail({
  name,
  email,
  identifier,
  userAgent,
  store,
}: {
  name: string;
  email: string;
  identifier: string;
  userAgent?: string | null;
  store?: EmailStoreKey;
}) {
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const html = loginAlertEmailTemplate(name, identifier, timestamp, userAgent);
  return sendEmail({
    to: email,
    subject: "Security Notice: New Sign-In to Your JYOMERA Account",
    html,
    templateName: "LOGIN_ALERT",
    store,
    metadata: { identifier, timestamp, userAgent },
  });
}

export async function sendFailedLoginAlertEmail({
  name,
  email,
  identifier,
  userAgent,
}: {
  name: string;
  email: string;
  identifier: string;
  userAgent?: string | null;
}) {
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const html = failedLoginAlertEmailTemplate(name, identifier, timestamp, userAgent);
  return sendEmail({
    to: email,
    subject: "Security Notice: Unsuccessful Login Attempt (JYOMERA)",
    html,
    templateName: "FAILED_LOGIN_ALERT",
    metadata: { identifier, timestamp, userAgent },
  });
}

export async function sendProfileUpdatedEmail({
  name,
  email,
  changesSummary,
}: {
  name: string;
  email: string;
  changesSummary: string;
}) {
  const html = profileUpdatedEmailTemplate(name, email, changesSummary);
  return sendEmail({
    to: email,
    subject: "Notice: Your JYOMERA Profile Was Updated",
    html,
    templateName: "PROFILE_UPDATED",
    metadata: { changesSummary },
  });
}

export async function sendAdminAccessAttemptAlertEmail({
  attemptEmail,
  userAgent,
}: {
  attemptEmail: string;
  userAgent?: string | null;
}) {
  const settings = await prisma.emailSettings.findFirst().catch(() => null);
  const configuredEmail = settings?.notifyAdminEmail || process.env.ADMIN_NOTIFY_EMAIL;
  const adminEmails = Array.from(
    new Set(
      ["bablusoni2825@gmail.com", "Kumar.bablu9547.sv@gmail.com", configuredEmail]
        .filter(Boolean)
        .map((e) => (e as string).toLowerCase().trim())
    )
  );

  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const html = adminAccessAttemptAlertEmailTemplate(attemptEmail, timestamp, userAgent);

  for (const recipient of adminEmails) {
    await sendEmail({
      to: recipient,
      subject: `[JYOMERA Security] Admin Console Access Attempt (${attemptEmail})`,
      html,
      templateName: "ADMIN_ACCESS_ATTEMPT_ALERT",
      metadata: { attemptEmail, timestamp, userAgent },
    }).catch((err) => console.error(`Admin alert dispatch to ${recipient} failed:`, err));
  }
  return { success: true, simulated: false };
}

export async function sendAccountDeletedEmail(user: { name: string; email: string }) {
  const html = accountDeletedEmailTemplate(user.name, user.email);
  return sendEmail({
    to: user.email,
    subject: "Notice: Your JYOMERA Account Has Been Closed",
    html,
    templateName: "ACCOUNT_DELETED",
    metadata: { userEmail: user.email },
  });
}

export async function sendOrderReachoutEmail(params: {
  recipientEmail: string;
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
  store?: EmailStoreKey;
  sentByAdminEmail?: string;
}) {
  const html = orderReachoutEmailTemplate(params);
  return sendEmail({
    to: params.recipientEmail,
    subject: params.subject,
    html,
    templateName: "ADMIN_ORDER_REACHOUT",
    store: params.store,
    metadata: {
      orderNumber: params.orderNumber,
      sentByAdmin: params.sentByAdminEmail,
      subject: params.subject,
      customerEmail: params.recipientEmail,
    },
  });
}

export async function sendAdminLoginOtpEmail({
  name,
  email,
  otpCode,
  expiryMinutes = 10,
  userAgent,
}: {
  name: string;
  email: string;
  otpCode: string;
  expiryMinutes?: number;
  userAgent?: string | null;
}) {
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const html = adminLoginOtpEmailTemplate(name, otpCode, expiryMinutes, timestamp, userAgent);

  let targetEmail = email;
  if (
    email.toLowerCase().endsWith("@fashioncart.shop") ||
    email.toLowerCase().endsWith("@jyomera.shop")
  ) {
    const settings = await prisma.emailSettings.findFirst().catch(() => null);
    const fallbackAdmin =
      settings?.notifyAdminEmail || process.env.ADMIN_NOTIFY_EMAIL || "bablusoni2825@gmail.com";
    if (fallbackAdmin) {
      targetEmail = fallbackAdmin;
    }
  }

  const result = await sendEmail({
    to: targetEmail,
    subject: "JYOMERA Admin Login Verification Code",
    html,
    templateName: "ADMIN_LOGIN_OTP",
    metadata: { adminEmail: email, deliveredTo: targetEmail, expiryMinutes, timestamp },
  });

  return { ...result, deliveredTo: targetEmail };
}
