import { NextRequest, NextResponse } from "next/server";
import { processLogisticsWebhook } from "@/lib/logistics/service";
import { verifyLogisticsWebhookRequest } from "@/lib/logistics/webhook-auth";
import { logSecurityEvent, getRequestIp } from "@/lib/security/audit";

export async function GET() {
  return NextResponse.json(
    { status: "ok", message: "JYOMERA Logistics Webhook Receiver Active" },
    { status: 200 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const auth = await verifyLogisticsWebhookRequest(req, rawBody);
    if (!auth.authorized) {
      logSecurityEvent({
        event: "WEBHOOK_AUTH_FAILED",
        severity: "WARN",
        ip: getRequestIp(req.headers),
        details: { endpoint: "logistics/tracking", reason: auth.reason },
      });
      return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
    }

    let body: Record<string, any> = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
    }

    // Shiprocket Test Ping handler
    if (!body || Object.keys(body).length === 0 || body.test || body.ping) {
      return NextResponse.json(
        { success: true, message: "Shiprocket Test Webhook Verified Successfully" },
        { status: 200 }
      );
    }

    // Shiprocket & Courier Webhook payload formats
    const awb = body.awb || body.awb_code || body.tracking_data?.awb_code || body.order_id;
    const eventStatus = body.current_status || body.status || body.tracking_data?.current_status;
    const location = body.location || body.scans?.[0]?.location || body.tracking_data?.location;
    const activity = body.activity || body.scans?.[0]?.activity || body.tracking_data?.status_description;

    if (!awb || !eventStatus) {
      return NextResponse.json(
        { success: true, message: "Payload received, acknowledged by receiver" },
        { status: 200 }
      );
    }

    const result = await processLogisticsWebhook(awb, eventStatus, location, activity, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    console.error("[LogisticsTrackingWebhook] Exception:", err);
    return NextResponse.json({ error: "Webhook processing error" }, { status: 500 });
  }
}
