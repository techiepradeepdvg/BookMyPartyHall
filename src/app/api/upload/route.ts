import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "video/mp4",
  "video/webm",
]);

export async function POST(req: Request) {
  try {
    await requireUser();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type. Allowed: JPG, PNG, WebP, GIF, SVG, MP4, WebM." },
        { status: 400 }
      );
    }

    // 10 MB limit for free-tier safety
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 10 MB free-tier limit." }, { status: 400 });
    }

    const ext = path.extname(file.name) || (file.type.startsWith("video/") ? ".mp4" : ".png");
    const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext.replace(/[^a-zA-Z0-9.]/g, "")}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    // On Vercel serverless, filesystem outside /tmp is read-only; return inline data URI for images
    if (process.env.VERCEL) {
      if (file.size > 2 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Uploads above 2 MB require Supabase Storage in serverless mode." },
          { status: 400 }
        );
      }
      const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
      return NextResponse.json({
        url: dataUrl,
        media_type: file.type.startsWith("video/") ? "video" : "image",
        size: file.size,
      });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, safeName), buffer);

    return NextResponse.json({
      url: `/uploads/${safeName}`,
      media_type: file.type.startsWith("video/") ? "video" : "image",
      size: file.size,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
