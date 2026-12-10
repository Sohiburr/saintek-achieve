import { NextResponse, type NextRequest } from "next/server";
import { ActivityAction, Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, parsePagination } from "@/lib/api-utils";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 20);

    const actionParam = sp.get("action")?.trim() || "";
    const entityType = sp.get("entityType")?.trim() || "";
    const userIdParam = sp.get("userId")?.trim() || "";

    const where: Prisma.ActivityLogWhereInput = {};

    // Admin sees all logs; Student sees only their own logs
    if (user.role !== "ADMIN") {
      where.userId = user.id;
    } else if (userIdParam) {
      where.userId = userIdParam;
    }

    if (
      actionParam &&
      Object.values(ActivityAction).includes(actionParam as ActivityAction)
    ) {
      where.action = actionParam as ActivityAction;
    }

    if (entityType) {
      where.entityType = entityType;
    }

    const [total, logs] = await Promise.all([
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json(
      {
        data: logs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil log aktivitas");
  }
}
