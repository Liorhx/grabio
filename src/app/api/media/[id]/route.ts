import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { Media } from "@/models/Media";

function toUint8Array(raw: unknown): Uint8Array {
  if (Buffer.isBuffer(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  if (raw instanceof Uint8Array) {
    return raw;
  }
  if (raw && typeof raw === "object") {
    const maybeBson = raw as {
      buffer?: Uint8Array | ArrayBuffer;
      value?: () => Uint8Array | Buffer;
    };
    if (typeof maybeBson.value === "function") {
      const val = maybeBson.value();
      return new Uint8Array(val);
    }
    if (maybeBson.buffer instanceof Uint8Array) {
      return maybeBson.buffer;
    }
    if (maybeBson.buffer instanceof ArrayBuffer) {
      return new Uint8Array(maybeBson.buffer);
    }
  }
  return new Uint8Array(0);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid media ID" }, { status: 400 });
    }

    await connectDB();
    const media = await Media.findById(id);
    if (!media) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const bytes = toUint8Array(media.data);
    if (bytes.byteLength === 0) {
      return NextResponse.json({ error: "Empty image data" }, { status: 404 });
    }

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": media.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/media/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load image" },
      { status: 500 }
    );
  }
}
