import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import {
  getMimeTypeFromExtension,
  resolveSafeUploadPath,
} from "@/lib/file-storage";

export const runtime = "nodejs";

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
    const resolvedPath = resolveSafeUploadPath(joined);
    if (!resolvedPath) {
      return NextResponse.json(
        { error: "Akses path tidak diizinkan" },
        { status: 400 }
      );
    }

    const stat = await fs.stat(resolvedPath).catch(() => null);
    if (!stat || !stat.isFile()) {
      return NextResponse.json(
        { error: "File tidak ditemukan" },
        { status: 404 }
      );
    }

    const buffer = await fs.readFile(resolvedPath);
    const contentType = getMimeTypeFromExtension(resolvedPath);
    const filename = path.basename(resolvedPath).replace(/["\r\n]/g, "");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `inline; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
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
