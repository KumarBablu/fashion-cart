import { NextRequest, NextResponse } from "next/server";
import { getDb, prisma, StoreType } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";

const STORES: StoreType[] = ["garments", "jewellery"];

function redactLogisticsSettings(s: any) {
  if (!s) return s;
  const { apiPassword, authToken, webhookSecret, ...safe } = s;
  return {
    ...safe,
    hasApiPassword: Boolean(apiPassword),
    hasWebhookSecret: Boolean(webhookSecret),
  };
}

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [settings, pickupLocations] = await Promise.all([
    prisma.logisticsSettings.findFirst(),
    prisma.pickupLocation.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  return NextResponse.json({
    settings: settings
      ? redactLogisticsSettings(settings)
      : {
          provider: "shiprocket",
          environment: "sandbox",
          autoFulfillEnabled: false,
          defaultGarmentWeight: 0.6,
          defaultJewelWeight: 0.15,
          hasApiPassword: false,
          hasWebhookSecret: false,
        },
    pickupLocations,
  });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const {
    provider,
    apiEmail,
    apiPassword,
    webhookSecret,
    environment,
    autoFulfillEnabled,
    defaultGarmentWeight,
    defaultJewelWeight,
    pickupLocation,
  } = body;

  const trimmedEmail = typeof apiEmail === "string" ? apiEmail.trim() : undefined;
  const trimmedPassword = typeof apiPassword === "string" && apiPassword.trim() ? apiPassword.trim() : undefined;
  const trimmedWebhookSecret = typeof webhookSecret === "string" && webhookSecret.trim() ? webhookSecret.trim() : undefined;

  let primaryUpdatedSettings: any = null;

  for (const storeName of STORES) {
    const db = getDb(storeName);
    const existingSettings = await db.logisticsSettings.findFirst();

    const credentialsChanged =
      (trimmedEmail !== undefined && trimmedEmail !== existingSettings?.apiEmail) ||
      (trimmedPassword !== undefined && trimmedPassword !== existingSettings?.apiPassword);

    const updatedSettings = existingSettings
      ? await db.logisticsSettings.update({
          where: { id: existingSettings.id },
          data: {
            provider: provider || existingSettings.provider,
            apiEmail: trimmedEmail !== undefined ? trimmedEmail : existingSettings.apiEmail,
            apiPassword: trimmedPassword !== undefined ? trimmedPassword : existingSettings.apiPassword,
            ...(trimmedWebhookSecret !== undefined ? { webhookSecret: trimmedWebhookSecret } : {}),
            ...(credentialsChanged ? { authToken: null, tokenExpiresAt: null } : {}),
            environment: environment || existingSettings.environment,
            autoFulfillEnabled: autoFulfillEnabled !== undefined ? autoFulfillEnabled : existingSettings.autoFulfillEnabled,
            defaultGarmentWeight: defaultGarmentWeight ? Number(defaultGarmentWeight) : existingSettings.defaultGarmentWeight,
            defaultJewelWeight: defaultJewelWeight ? Number(defaultJewelWeight) : existingSettings.defaultJewelWeight,
          },
        })
      : await db.logisticsSettings.create({
          data: {
            provider: provider || "shiprocket",
            apiEmail: trimmedEmail,
            apiPassword: trimmedPassword,
            webhookSecret: trimmedWebhookSecret,
            environment: environment || "sandbox",
            autoFulfillEnabled: Boolean(autoFulfillEnabled),
            defaultGarmentWeight: Number(defaultGarmentWeight || 0.6),
            defaultJewelWeight: Number(defaultJewelWeight || 0.15),
          },
        });

    if (storeName === "garments") {
      primaryUpdatedSettings = updatedSettings;
    }

    if (pickupLocation && pickupLocation.addressLine1) {
      const existingPickup = await db.pickupLocation.findFirst({ where: { isDefault: true } });
      if (existingPickup) {
        await db.pickupLocation.update({
          where: { id: existingPickup.id },
          data: {
            nickname: pickupLocation.nickname || existingPickup.nickname,
            contactPerson: pickupLocation.contactPerson || existingPickup.contactPerson,
            phone: pickupLocation.phone || existingPickup.phone,
            addressLine1: pickupLocation.addressLine1 || existingPickup.addressLine1,
            city: pickupLocation.city || existingPickup.city,
            state: pickupLocation.state || existingPickup.state,
            pinCode: pickupLocation.pinCode || existingPickup.pinCode,
          },
        });
      } else {
        await db.pickupLocation.create({
          data: {
            locationCode: `HUB-${storeName.toUpperCase()}-01`,
            store: "all",
            nickname: pickupLocation.nickname || "Primary Logistics Dispatch Hub",
            contactPerson: pickupLocation.contactPerson || "JYOMERA Logistics",
            phone: pickupLocation.phone || "9876543210",
            addressLine1: pickupLocation.addressLine1,
            city: pickupLocation.city,
            state: pickupLocation.state,
            pinCode: pickupLocation.pinCode,
            isDefault: true,
          },
        });
      }
    }
  }

  return NextResponse.json({ success: true, settings: redactLogisticsSettings(primaryUpdatedSettings) });
}
