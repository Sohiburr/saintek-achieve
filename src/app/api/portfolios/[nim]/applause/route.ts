import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

const applauseSchema = z.object({
  action: z.enum(["add", "remove"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ nim: string }> }
) {
  try {
    const { nim } = await context.params;
    const identifier = decodeURIComponent(nim || "").trim();

    if (!identifier) {
      return NextResponse.json(
        { error: "Parameter NIM atau slug portofolio tidak valid" },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = applauseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Body harus berisi { action: "add" | "remove" }' },
        { status: 400 }
      );
    }

    const { action } = parsed.data;

    const profile = await prisma.studentProfile.findFirst({
      where: {
        OR: [{ nim: identifier }, { portfolioSlug: identifier }],
      },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!profile) {
      return NextResponse.json(
        { error: "Portofolio mahasiswa tidak ditemukan" },
        { status: 404 }
      );
    }

    let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
    try {
      user = await getCurrentUser();
    } catch {
      user = null;
    }

    if (user && user.id === profile.userId) {
      return NextResponse.json(
        {
          error:
            "Anda tidak dapat memberikan apresiasi ke portofolio sendiri",
        },
        { status: 403 }
      );
    }

    let nextCount = 0;
    if (action === "add") {
      const updated = await prisma.studentProfile.update({
        where: { id: profile.id },
        data: {
          applauseCount: {
            increment: 1,
          },
        },
        select: { applauseCount: true },
      });
      nextCount = updated.applauseCount;
    } else {
      // Atomic floor-safe decrement (never drops below 0)
      await prisma.studentProfile.updateMany({
        where: {
          id: profile.id,
          applauseCount: { gt: 0 },
        },
        data: {
          applauseCount: {
            decrement: 1,
          },
        },
      });
      const latest = await prisma.studentProfile.findUnique({
        where: { id: profile.id },
        select: { applauseCount: true },
      });
      nextCount = latest?.applauseCount ?? 0;
    }

    return NextResponse.json(
      {
        applauseCount: nextCount,
        applaused: action === "add",
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memproses apresiasi");
  }
}
