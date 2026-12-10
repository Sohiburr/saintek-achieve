import { NextResponse, type NextRequest } from "next/server";
import * as XLSX from "xlsx";
import {
  AchievementCategory,
  AchievementStatus,
  Prisma,
} from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const sp = request.nextUrl.searchParams;
    const studyProgramId = sp.get("studyProgramId")?.trim() || "";
    const category = sp.get("category")?.trim() || "";
    const yearParam = sp.get("year")?.trim() || "";
    const startYearParam = sp.get("startYear")?.trim() || "";
    const endYearParam = sp.get("endYear")?.trim() || "";
    const statusParam = sp.get("status")?.trim() || "";

    const where: Prisma.AchievementWhereInput = {};

    if (studyProgramId) {
      where.student = { studyProgramId };
    }
    if (
      category &&
      Object.values(AchievementCategory).includes(category as AchievementCategory)
    ) {
      where.category = category as AchievementCategory;
    }
    if (yearParam) {
      const parsedYear = Number.parseInt(yearParam, 10);
      if (Number.isFinite(parsedYear)) {
        where.year = parsedYear;
      }
    } else if (startYearParam || endYearParam) {
      const sy = startYearParam ? Number.parseInt(startYearParam, 10) : NaN;
      const ey = endYearParam ? Number.parseInt(endYearParam, 10) : NaN;
      if (Number.isFinite(sy) && Number.isFinite(ey) && ey < sy) {
        return NextResponse.json(
          {
            error:
              "Rentang tahun tidak valid: Tahun akhir tidak boleh lebih kecil dari tahun awal",
          },
          { status: 400 }
        );
      }
      const yearFilter: Prisma.IntFilter = {};
      if (Number.isFinite(sy)) yearFilter.gte = sy;
      if (Number.isFinite(ey)) yearFilter.lte = ey;
      if (Object.keys(yearFilter).length > 0) {
        where.year = yearFilter;
      }
    }
    if (
      statusParam &&
      Object.values(AchievementStatus).includes(statusParam as AchievementStatus)
    ) {
      where.status = statusParam as AchievementStatus;
    }

    const achievements = await prisma.achievement.findMany({
      where,
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            studyProgram: true,
          },
        },
        verifiedBy: { select: { name: true } },
      },
      orderBy: [{ year: "desc" }, { eventDate: "desc" }],
    });

    const rows = achievements.map((ach, index) => ({
      No: index + 1,
      NIM: ach.student.nim,
      "Nama Mahasiswa": ach.student.user.name,
      Email: ach.student.user.email,
      "Kode Prodi": ach.student.studyProgram.code,
      "Program Studi": ach.student.studyProgram.nameId,
      "Judul Prestasi": ach.title,
      Kategori: ach.category,
      Tingkat: ach.level,
      Peringkat: ach.rank ?? "-",
      Penyelenggara: ach.organizer,
      "Tanggal Kegiatan": ach.eventDate.toISOString().slice(0, 10),
      Tahun: ach.year,
      Status: ach.status,
      "Catatan Admin": ach.adminNote ?? "-",
      "Diverifikasi Oleh": ach.verifiedBy?.name ?? "-",
      "Tanggal Verifikasi": ach.verifiedAt
        ? ach.verifiedAt.toISOString().slice(0, 10)
        : "-",
    }));

    const worksheet = XLSX.utils.json_to_sheet(
      rows.length > 0
        ? rows
        : [
            {
              No: "-",
              NIM: "-",
              "Nama Mahasiswa": "Tidak ada data prestasi sesuai filter",
            },
          ]
    );

    worksheet["!cols"] = [
      { wch: 5 },
      { wch: 18 },
      { wch: 24 },
      { wch: 26 },
      { wch: 12 },
      { wch: 24 },
      { wch: 36 },
      { wch: 22 },
      { wch: 16 },
      { wch: 16 },
      { wch: 28 },
      { wch: 16 },
      { wch: 8 },
      { wch: 12 },
      { wch: 30 },
      { wch: 24 },
      { wch: 18 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Prestasi Mahasiswa");

    const buffer = XLSX.write(workbook, {
      type: "buffer",
      bookType: "xlsx",
    }) as Buffer;

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `laporan-prestasi-fst-${dateStamp}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buffer.length),
      },
    });
  } catch (error) {
    return handleApiError(error, "Gagal mengekspor data prestasi ke Excel");
  }
}
