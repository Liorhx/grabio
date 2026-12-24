import { NextResponse } from "next/server";
import { AdminAuthError, logAdminActivity, requireAdmin } from "@/lib/auth/admin-auth";
import { connectDB } from "@/lib/db/connect";
import { Media } from "@/models/Media";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  detectImageMimeFromBytes,
  MAX_IMAGE_BYTES,
} from "@/lib/security/image-upload";
import { getClientIp } from "@/lib/security/rate-limit";
import { sanitizeText } from "@/lib/security/sanitize";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const admin = await requireAdmin(["super_admin", "admin"]);
    const formData = await request.formData();
    const files = formData.getAll("files");

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "No image files provided" },
        { status: 400 }
      );
    }

    if (files.length > 20) {
      return NextResponse.json(
        { error: "Upload at most 20 images at once" },
        { status: 400 }
      );
    }

    await connectDB();
    const uploaded: Array<{ url: string; alt: string }> = [];

    for (const entry of files) {
      if (!(entry instanceof File)) {
        return NextResponse.json(
          { error: "Invalid file payload" },
          { status: 400 }
        );
      }

      if (entry.size <= 0 || entry.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: `File "${entry.name}" must be between 1 byte and 4 MB` },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await entry.arrayBuffer());
      const detectedMime = detectImageMimeFromBytes(buffer);
      if (!detectedMime) {
        return NextResponse.json(
          {
            error: `File "${entry.name}" is not a valid JPEG, PNG, or WebP image`,
          },
          { status: 400 }
        );
      }

      const safeFilename = sanitizeText(entry.name, 120) || "product-image";
      const media = await Media.create({
        filename: safeFilename,
        mimeType: detectedMime,
        size: buffer.length,
        data: buffer,
        uploadedBy: admin.email,
      });

      uploaded.push({
        url: `/api/media/${String(media._id)}`,
        alt: safeFilename.replace(/\.[^.]+$/, ""),
      });
    }

    await logAdminActivity({
      admin,
      action: "MEDIA_UPLOADED",
      entityType: "Product",
      summary: `Uploaded ${uploaded.length} product image(s)`,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ images: uploaded }, { status: 201 });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/admin/upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload images" },
      { status: 500 }
    );
  }
}
