import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return NextResponse.json(
      { user: null },
      { status: 200, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  return NextResponse.json(
    {
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
    },
    { status: 200, headers: { "Cache-Control": "no-store, private" } }
  );
}
