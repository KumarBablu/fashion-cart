/**
 * Unified Mobile SMS & WhatsApp Notification Dispatcher
 * Supports: Meta WhatsApp Cloud API, Twilio WhatsApp, Twilio SMS, and Fast2SMS.
 */

import { formatINR } from "@/lib/format";

export type NotificationStoreKey = "garments" | "jewellery";

type SmsOptions = {
  to: string; // Mobile number (e.g. 9876543210 or +919876543210)
  message: string;
  templateType:
    | "WELCOME"
    | "LOGIN_ALERT"
    | "ORDER_PLACED"
    | "PAYMENT_PENDING"
    | "PAYMENT_REVIEW"
    | "PAYMENT_VERIFIED"
    | "PAYMENT_REJECTED"
    | "ORDER_PROGRESS"
    | "ORDER_SHIPPED"
    | "ORDER_DELIVERED"
    | "ORDER_CANCELLED"
    | "ORDER_REJECTED"
    | "REFUND_PROCESSED"
    | "OTP";
  store?: NotificationStoreKey;
};

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : null) ||
  "https://jyomera.vercel.app"
).replace(/\/+$/, "");

function storeQs(store?: NotificationStoreKey): string {
  return store === "jewellery" ? "?store=jewellery" : "";
}

/**
 * Dispatches automated WhatsApp message (if Meta Cloud API or Twilio WhatsApp configured)
 * AND SMS (if Fast2SMS / Twilio SMS configured), falling back gracefully to structured log output.
 */
export async function sendMobileSms(
  opts: SmsOptions
): Promise<{ success: boolean; simulated: boolean; channel?: string; error?: string }> {
  const cleanPhone = opts.to.replace(/[^0-9]/g, "").slice(-10);

  if (!cleanPhone || cleanPhone.length < 10) {
    console.warn(`[NOTIFY ABORTED] Invalid mobile phone number: ${opts.to}`);
    return { success: false, simulated: false, error: "Invalid mobile phone number." };
  }

  let deliveredLive = false;
  const channels: string[] = [];

  // 1A. Meta WhatsApp Business Cloud API (Optional Live Automated WhatsApp)
  const waToken = process.env.META_WHATSAPP_TOKEN || process.env.WHATSAPP_CLOUD_TOKEN;
  const waPhoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (waToken && waPhoneId) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${waToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: `91${cleanPhone}`,
          type: "text",
          text: { preview_url: false, body: opts.message },
        }),
      });
      if (res.ok) {
        deliveredLive = true;
        channels.push("WHATSAPP_CLOUD");
        console.log(`[WHATSAPP SENT VIA META] To: +91${cleanPhone} [${opts.templateType}]`);
      } else {
        const errData = await res.json().catch(() => null);
        console.error("[META WHATSAPP ERROR]:", errData);
      }
    } catch (err) {
      console.error("[META WHATSAPP DISPATCH ERROR]:", err);
    }
  }

  // 1B. Twilio WhatsApp API (Optional Live Automated WhatsApp)
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioWaFrom = process.env.TWILIO_WHATSAPP_FROM;
  if (twilioSid && twilioToken && twilioWaFrom) {
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const fromVal = twilioWaFrom.startsWith("whatsapp:") ? twilioWaFrom : `whatsapp:${twilioWaFrom}`;
      const body = new URLSearchParams({
        To: `whatsapp:+91${cleanPhone}`,
        From: fromVal,
        Body: opts.message,
      });

      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      if (res.ok) {
        deliveredLive = true;
        channels.push("TWILIO_WHATSAPP");
        console.log(`[WHATSAPP SENT VIA TWILIO] To: +91${cleanPhone} [${opts.templateType}]`);
      }
    } catch (err) {
      console.error("[TWILIO WHATSAPP ERROR]:", err);
    }
  }

  // 2A. Fast2SMS Integration (Indian SMS Gateway)
  const fast2SmsApiKey = process.env.FAST2SMS_API_KEY;
  if (fast2SmsApiKey) {
    try {
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2SmsApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: opts.message,
          language: "english",
          flash: 0,
          numbers: cleanPhone,
        }),
      });

      const data = await res.json();
      if (data.return) {
        deliveredLive = true;
        channels.push("FAST2SMS");
        console.log(`[SMS SENT VIA FAST2SMS] To: ${cleanPhone} [${opts.templateType}]`);
      } else {
        console.error("[FAST2SMS ERROR]:", data);
      }
    } catch (err) {
      console.error("[FAST2SMS DISPATCH ERROR]:", err);
    }
  }

  // 2B. Twilio SMS Integration
  const twilioFrom = process.env.TWILIO_PHONE_NUMBER;
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const body = new URLSearchParams({
        To: `+91${cleanPhone}`,
        From: twilioFrom,
        Body: opts.message,
      });

      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });

      if (res.ok) {
        deliveredLive = true;
        channels.push("TWILIO_SMS");
        console.log(`[SMS SENT VIA TWILIO] To: +91${cleanPhone} [${opts.templateType}]`);
      }
    } catch (err) {
      console.error("[TWILIO SMS ERROR]:", err);
    }
  }

  if (deliveredLive) {
    return { success: true, simulated: false, channel: channels.join("+") };
  }

  // 3. Simulated / Log Mode when no WhatsApp/SMS provider credentials are configured
  console.log(`\n======================================================`);
  console.log(`[MOBILE WHATSAPP/SMS QUEUED (Configure META_WHATSAPP_* / TWILIO_* / FAST2SMS_API_KEY)]`);
  console.log(`Store: ${opts.store || "garments"} | Type: ${opts.templateType}`);
  console.log(`To: +91 ${cleanPhone}`);
  console.log(`Message: ${opts.message}`);
  console.log(`======================================================\n`);

  return { success: true, simulated: true, channel: "SIMULATED" };
}

// -------------------------------------------------------------
// PRE-BUILT MULTI-STORE SMS & WHATSAPP TEMPLATES
// -------------------------------------------------------------

export function formatWelcomeSms(name: string, store?: NotificationStoreKey) {
  return `JYOMERA: Welcome ${name}! Your account is ready. Use code FIRST10 for 10% OFF at ${APP_URL}/shop${storeQs(store)}`;
}

export function formatLoginAlertSms(name: string) {
  return `JYOMERA Security Alert: Namaste ${name}, a new login to your account was just completed. If this wasn't you, reset your password at ${APP_URL}/forgot-password`;
}

export function formatPaymentPendingSms(
  order: { orderNumber: string; total: any; user: { name: string }; id: string },
  store?: NotificationStoreKey
) {
  return `JYOMERA: Namaste ${order.user.name}, order #${order.orderNumber} (${formatINR(order.total)}) is reserved. Complete payment here: ${APP_URL}/checkout/${order.id}/payment${storeQs(store)}`;
}

export function formatOrderPlacedSms(
  order: { orderNumber: string; total: any; user: { name: string }; id: string },
  store?: NotificationStoreKey
) {
  return `JYOMERA: Namaste ${order.user.name}! Your order #${order.orderNumber} for ${formatINR(order.total)} is received and confirmed. Track status: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatPaymentVerifiedSms(
  order: { orderNumber: string; user: { name: string }; id: string },
  store?: NotificationStoreKey
) {
  return `JYOMERA: Great news ${order.user.name}! Payment for order #${order.orderNumber} is verified. Processing for dispatch. Track/Invoice: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatPaymentRejectedSms(
  order: { orderNumber: string; user: { name: string }; id: string },
  store?: NotificationStoreKey
) {
  return `JYOMERA: Action needed for order #${order.orderNumber}, ${order.user.name}. We could not verify your payment proof. Resubmit here: ${APP_URL}/checkout/${order.id}/payment${storeQs(store)}`;
}

export function formatOrderProgressSms(
  order: { orderNumber: string; user: { name: string }; id: string },
  statusLabel: string,
  store?: NotificationStoreKey
) {
  return `JYOMERA: Order #${order.orderNumber} update — ${statusLabel}. Track live progress: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatOrderShippedSms(
  order: { orderNumber: string; user: { name: string }; carrierName?: string | null; trackingNumber?: string | null; id: string },
  store?: NotificationStoreKey
) {
  const carrier = order.carrierName || "Express Courier";
  const awb = order.trackingNumber || "Assigned";
  return `JYOMERA: Your order #${order.orderNumber} has shipped with ${carrier} (AWB: ${awb}). Track live package: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatOrderDeliveredSms(
  order: { orderNumber: string; user: { name: string }; id: string },
  store?: NotificationStoreKey
) {
  return `JYOMERA: Your order #${order.orderNumber} has been delivered! Track / review anytime: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatOrderCancelledSms(
  order: { orderNumber: string; total: any; user: { name: string }; id: string },
  store?: NotificationStoreKey
) {
  return `JYOMERA: Your order #${order.orderNumber} has been cancelled. Details: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatRefundProcessedSms(
  order: { orderNumber: string; user: { name: string }; id: string },
  amount: any,
  store?: NotificationStoreKey
) {
  return `JYOMERA: Refund of ${formatINR(amount)} for order #${order.orderNumber} has been initiated/processed to your source account. Track: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

export function formatOrderRejectedSms(
  order: { orderNumber: string; user: { name: string }; id: string },
  info: { isPrepaid: boolean; refundAmount: any; creditTimeline: string; reason: string },
  store?: NotificationStoreKey
) {
  if (info.isPrepaid) {
    return `JYOMERA Apologies: Order #${order.orderNumber} could not be fulfilled (${info.reason}). Full refund of ${formatINR(info.refundAmount)} has been initiated (${info.creditTimeline}). Track: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
  }
  return `JYOMERA Apologies: Order #${order.orderNumber} could not be fulfilled (${info.reason}). No amount was charged. Details: ${APP_URL}/account/orders/${order.id}${storeQs(store)}`;
}

/**
 * Builds a direct WhatsApp click-to-chat URL with pre-filled order update message.
 */
export function getWhatsAppShareUrl(phone: string, message: string) {
  const cleanPhone = phone.replace(/[^0-9]/g, "").slice(-10);
  const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}
