import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

const markReadSchema = z.object({
  id: z.string().trim().optional(),
  ids: z.array(z.string().trim()).optional(),
  markAll: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const unreadOnly = request.nextUrl.searchParams.get("unreadOnly") === "true";

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: user.id,
          ...(unreadOnly ? { isRead: false } : {}),
        },
        include: {
          relatedAchievement: {
            select: {
              id: true,
              title: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

    return NextResponse.json(
      { data: notifications, unreadCount },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil notifikasi");
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json().catch(() => ({}));
    const parsed = markReadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload notifikasi tidak valid" },
        { status: 400 }
      );
    }

    const { id, ids, markAll } = parsed.data;

    if (markAll || (!id && (!ids || ids.length === 0))) {
      const result = await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json(
        {
          message: "Semua notifikasi ditandai sudah dibaca",
          updatedCount: result.count,
        },
        { status: 200 }
      );
    }

    const targetIds = ids && ids.length > 0 ? ids : id ? [id] : [];
    const result = await prisma.notification.updateMany({
      where: {
        userId: user.id,
        id: { in: targetIds },
      },
      data: { isRead: true },
    });

    return NextResponse.json(
      {
        message: "Notifikasi ditandai sudah dibaca",
        updatedCount: result.count,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui status notifikasi");
  }
}
