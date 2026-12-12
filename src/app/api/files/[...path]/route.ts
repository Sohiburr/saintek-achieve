import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import {
  getMimeTypeFromExtension,
  resolveSafeDemoAssetPath,
  resolveSafeUploadPath,
} from "@/lib/file-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function findExistingFile(joinedPath: string): Promise<string | null> {
  const uploadPath = resolveSafeUploadPath(joinedPath);
  if (uploadPath) {
    const stat = await fs.stat(uploadPath).catch(() => null);
    if (stat?.isFile()) return uploadPath;
  }

  // Fallback to bundled public/demo-assets (for Vercel / serverless deployments)
  const demoPath = resolveSafeDemoAssetPath(joinedPath);
  if (demoPath) {
    const stat = await fs.stat(demoPath).catch(() => null);
    if (stat?.isFile()) return demoPath;
  }

  return null;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: segments } = await context.params;
    if (!segments || segments.length === 0) {
      return NextResponse.json(
        { error: "Path file tidak valid" },
        { status: 400 }
      );
    }

    const joined = segments.join("/");
    const resolvedUpload = resolveSafeUploadPath(joined);
    if (!resolvedUpload) {
      return NextResponse.json(
        { error: "Akses path tidak diizinkan" },
        { status: 400 }
      );
    }

    const filePath = await findExistingFile(joined);
    if (!filePath) {
      return NextResponse.json(
        { error: "File tidak ditemukan" },
        { status: 404 }
      );
    }

    const buffer = await fs.readFile(filePath);
    const contentType = getMimeTypeFromExtension(filePath);
    const filename = path.basename(filePath).replace(/["\r\n]/g, "");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `inline; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Serve file error:", error);
    return NextResponse.json(
      { error: "Gagal memuat file" },
      { status: 500 }
    );
  }
}
