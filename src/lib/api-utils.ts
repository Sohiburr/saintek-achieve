import { NextResponse } from "next/server";
import { ActivityAction, Prisma } from "@prisma/client";
import { AuthError } from "@/lib/auth";
import { FileValidationError } from "@/lib/file-storage";
import { prisma } from "@/lib/prisma";

export function handleApiError(error: unknown, fallbackMessage: string) {
  if (error instanceof AuthError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }

  if (error instanceof FileValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Data duplikat terdeteksi pada kolom unik." },
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "Data tidak ditemukan." },
        { status: 404 }
      );
    }
  }

  console.error(fallbackMessage, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

export function parsePagination(searchParams: URLSearchParams, defaultLimit = 10) {
  const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const rawLimit = Number.parseInt(
    searchParams.get("limit") || String(defaultLimit),
    10
  );

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : defaultLimit;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

export async function logActivity(params: {
  userId: string;
  action: ActivityAction;
  entityType: string;
  entityId: string;
  description: string;
  tx?: Prisma.TransactionClient;
}) {
  const client = params.tx ?? prisma;
  await client.activityLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      description: params.description,
    },
  });
}

export function getFormString(formData: FormData, key: string): string | undefined {
  const val = formData.get(key);
  if (typeof val !== "string") return undefined;
  return val.trim();
}

export function getFormFile(formData: FormData, key: string): File | null {
  const val = formData.get(key);
  if (val instanceof File && val.size > 0) {
    return val;
  }
  return null;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isFutureDateInput(dateStr: string): boolean {
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed > getTodayDateString();
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  return parsed.getTime() > todayEnd.getTime();
}
