import { NextRequest, NextResponse } from "next/server";
import { touchCurrentSession, destroyCurrentSession, getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: { "Cache-Control": "no-store, private" } }
    );
  }
  return NextResponse.json(
    { authenticated: true, role: user.role },
    { status: 200, headers: { "Cache-Control": "no-store, private" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const result = await touchCurrentSession(req);
    if (!result.authenticated) {
      await destroyCurrentSession(req);
      return NextResponse.json(
        { authenticated: false, reason: "expired" },
        { status: 200, headers: { "Cache-Control": "no-store, private" } }
      );
    }
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: { "Cache-Control": "no-store, private" } }
    );
  }
}
