import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";
import { saveImageUpload, UploadError } from "@/lib/upload";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    const { relativePath } = await saveImageUpload(file, "products");
    const isDataUri = relativePath.startsWith("data:");
    const publicUrl = isDataUri ? relativePath : `/uploads/${relativePath}`;
    return NextResponse.json({ url: publicUrl });
  } catch (error: any) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Error in promotional upload route:", error);
    return NextResponse.json(
      { error: "Failed to process image file" },
      { status: 500 }
    );
  }
}
