import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";

export type UploadFolder = "profiles" | "certificates" | "docs";

export class FileValidationError extends Error {
  public readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

export const UPLOAD_ROOT = path.resolve(process.cwd(), "storage", "uploads");
export const DEMO_ASSETS_ROOT = path.resolve(
  process.cwd(),
  "public",
  "demo-assets"
);

const MAX_SIZE_BYTES: Record<UploadFolder, number> = {
  profiles: 5 * 1024 * 1024, // 5 MB
  docs: 5 * 1024 * 1024, // 5 MB
  certificates: 10 * 1024 * 1024, // 10 MB
};

interface AllowedTypeSpec {
  ext: ".pdf" | ".jpg" | ".png";
  mimes: string[];
  checkMagicBytes: (buf: Buffer) => boolean;
}

const PDF_SPEC: AllowedTypeSpec = {
  ext: ".pdf",
  mimes: ["application/pdf"],
  checkMagicBytes: (buf) =>
    buf.length >= 5 &&
    buf[0] === 0x25 && // %
    buf[1] === 0x50 && // P
    buf[2] === 0x44 && // D
    buf[3] === 0x46 && // F
    buf[4] === 0x2d, // -
};

const JPG_SPEC: AllowedTypeSpec = {
  ext: ".jpg",
  mimes: ["image/jpeg", "image/jpg"],
  checkMagicBytes: (buf) =>
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
};

const PNG_SPEC: AllowedTypeSpec = {
  ext: ".png",
  mimes: ["image/png"],
  checkMagicBytes: (buf) =>
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a,
};

const ALLOWED_BY_FOLDER: Record<UploadFolder, AllowedTypeSpec[]> = {
  profiles: [JPG_SPEC, PNG_SPEC],
  docs: [JPG_SPEC, PNG_SPEC],
  certificates: [PDF_SPEC, JPG_SPEC, PNG_SPEC],
};

function normalizeExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return ext === ".jpeg" ? ".jpg" : ext;
}

function isRemoteUrl(input: string): boolean {
  return /^https?:\/\//i.test(input.trim());
}

function hasVercelBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export interface SavedFileResult {
  relativePath: string; // Local: "storage/uploads/<folder>/<uuid>.ext" | Vercel Blob: "https://..."
  originalName: string;
  mimeType: string;
  size: number;
}

/**
 * Validates extension, MIME type, size limit, and magic bytes.
 * Hybrid storage:
 * - When BLOB_READ_WRITE_TOKEN is configured (Vercel): uploads to Vercel Blob (public).
 * - Otherwise (localhost): saves locally to storage/uploads/<folder>/<uuid><ext>.
 */
export async function saveUploadedFile(
  file: File,
  folder: UploadFolder
): Promise<SavedFileResult> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new FileValidationError("File unggahan tidak valid.");
  }

  const maxBytes = MAX_SIZE_BYTES[folder];
  if (file.size <= 0) {
    throw new FileValidationError("File tidak boleh kosong.");
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new FileValidationError(
      `Ukuran file melebihi batas maksimal ${maxMb} MB.`
    );
  }

  const rawName = path.basename(file.name || "file");
  const normalizedExt = normalizeExtension(rawName);
  const mime = (file.type || "").toLowerCase().trim();
  const allowedSpecs = ALLOWED_BY_FOLDER[folder];

  const matchedSpec = allowedSpecs.find(
    (spec) => spec.ext === normalizedExt && spec.mimes.includes(mime)
  );

  if (!matchedSpec) {
    const allowedLabels = allowedSpecs
      .map((s) => s.ext.slice(1).toUpperCase())
      .join(", ");
    throw new FileValidationError(
      `Tipe file tidak diizinkan. Format yang diterima: ${allowedLabels}.`
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!matchedSpec.checkMagicBytes(buffer)) {
    throw new FileValidationError(
      "Isi file (magic bytes) tidak sesuai dengan ekstensi dan tipe MIME yang dideklarasikan."
    );
  }

  const safeFilename = `${crypto.randomUUID()}${matchedSpec.ext}`;
  const safeOriginalName = rawName.replace(/[^\w.\- ()]/g, "_").slice(0, 180);

  // Hybrid Mode 1: Vercel Blob (production / serverless)
  if (hasVercelBlobToken()) {
    const blob = await put(`${folder}/${safeFilename}`, buffer, {
      access: "public",
      contentType: matchedSpec.mimes[0],
    });

    return {
      relativePath: blob.url,
      originalName: safeOriginalName,
      mimeType: mime,
      size: buffer.length,
    };
  }

  // Hybrid Mode 2: Local filesystem (localhost)
  const targetDir = path.resolve(UPLOAD_ROOT, folder);
  if (!targetDir.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new FileValidationError("Folder tujuan tidak valid.");
  }

  await fs.mkdir(targetDir, { recursive: true });

  const absolutePath = path.resolve(targetDir, safeFilename);
  if (!absolutePath.startsWith(targetDir + path.sep)) {
    throw new FileValidationError("Path file tujuan tidak aman.");
  }

  await fs.writeFile(absolutePath, buffer);

  return {
    relativePath: `storage/uploads/${folder}/${safeFilename}`,
    originalName: safeOriginalName,
    mimeType: mime,
    size: buffer.length,
  };
}

function resolveInsideRoot(rootDir: string, inputPath: string): string | null {
  if (!inputPath || inputPath.includes("\0")) {
    return null;
  }

  let normalized = inputPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (normalized.startsWith("storage/uploads/")) {
    normalized = normalized.slice("storage/uploads/".length);
  } else if (normalized.startsWith("demo-assets/")) {
    normalized = normalized.slice("demo-assets/".length);
  }

  const segments = normalized.split("/").filter(Boolean);
  if (
    segments.length < 2 ||
    segments.some(
      (seg) =>
        seg === "." || seg === ".." || seg.startsWith(".") || seg.includes(":")
    )
  ) {
    return null;
  }

  const resolved = path.resolve(rootDir, ...segments);
  if (!resolved.startsWith(rootDir + path.sep)) {
    return null;
  }

  return resolved;
}

/**
 * Resolves a stored relative path safely inside storage/uploads.
 */
export function resolveSafeUploadPath(inputPath: string): string | null {
  return resolveInsideRoot(UPLOAD_ROOT, inputPath);
}

/**
 * Resolves a demo asset fallback path safely inside public/demo-assets.
 */
export function resolveSafeDemoAssetPath(inputPath: string): string | null {
  return resolveInsideRoot(DEMO_ASSETS_ROOT, inputPath);
}

/**
 * Safely deletes a stored file (Vercel Blob URL or local storage/uploads file).
 * Never deletes static public/demo-assets files and never throws on missing files.
 */
export async function deleteStoredFile(
  storedPath: string | null | undefined
): Promise<void> {
  if (!storedPath) return;

  // Remote Vercel Blob URL
  if (isRemoteUrl(storedPath)) {
    if (!hasVercelBlobToken()) return;
    try {
      await del(storedPath);
    } catch (error) {
      console.error("Failed to delete Vercel Blob:", storedPath, error);
    }
    return;
  }

  // Never delete bundled static demo assets
  if (storedPath.startsWith("/demo-assets/") || storedPath.startsWith("demo-assets/")) {
    return;
  }

  const resolved = resolveSafeUploadPath(storedPath);
  if (!resolved) return;

  try {
    await fs.unlink(resolved);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code !== "ENOENT") {
      console.error("Failed to delete stored file:", resolved, err);
    }
  }
}

/**
 * Rollback helper to remove newly uploaded files when a DB operation fails.
 */
export async function cleanupUploadedFiles(
  paths: Array<string | null | undefined>
): Promise<void> {
  await Promise.all(paths.map((p) => deleteStoredFile(p)));
}

export function getMimeTypeFromExtension(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".pdf":
      return "application/pdf";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    default:
      return "application/octet-stream";
  }
}
