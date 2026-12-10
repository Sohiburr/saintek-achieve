"use client";

import * as React from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";

const CATEGORIES = [
  "AKADEMIK",
  "NONAKADEMIK",
  "PENELITIAN",
  "KOMPETISI",
  "ORGANISASI",
  "PELATIHAN",
  "PENGABDIAN_MASYARAKAT",
] as const;

interface StudyProgram {
  id: string;
  code: string;
  nameId: string;
  nameEn: string;
}

interface ReportData {
  summary: {
    total: number;
    verified: number;
    pending: number;
    rejected: number;
  };
  byStudyProgram: Array<{
    studyProgram: StudyProgram;
    total: number;
    verified: number;
    pending: number;
    rejected: number;
  }>;
  achievements: Array<{
    id: string;
    title: string;
    category: string;
    level: string;
    organizer: string;
    year: number;
    status: "PENDING" | "VERIFIED" | "REJECTED";
    student: {
      nim: string;
      user: { name: string };
      studyProgram: StudyProgram;
    };
  }>;
}

export function AdminReportsTab({
  studyPrograms,
}: {
  studyPrograms: StudyProgram[];
}) {
  const { locale, t } = useLanguage();
  const toast = useToast();

  const [studyProgramId, setStudyProgramId] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [startYear, setStartYear] = React.useState("");
  const [endYear, setEndYear] = React.useState("");
  const [report, setReport] = React.useState<ReportData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const years = [2026, 2025, 2024, 2023, 2022, 2021];
  const isInvalidYearRange =
    Boolean(startYear) &&
    Boolean(endYear) &&
    Number(endYear) < Number(startYear);

  React.useEffect(() => {
    if (isInvalidYearRange) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const params = new URLSearchParams();
    if (studyProgramId) params.set("studyProgramId", studyProgramId);
    if (category) params.set("category", category);
    if (startYear) params.set("startYear", startYear);
    if (endYear) params.set("endYear", endYear);

    fetch(`/api/admin/reports?${params.toString()}`, { cache: "no-store" })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          toast.error(json.error || t("common.errorGeneric"));
          return null;
        }
        return json as ReportData;
      })
      .then((json) => {
        if (json) setReport(json);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studyProgramId, category, startYear, endYear, isInvalidYearRange, toast, t]);

  const handleExportExcel = () => {
    if (isInvalidYearRange) {
      toast.error(t("admin.reports.invalidYearRange"));
      return;
    }
    const params = new URLSearchParams();
    if (studyProgramId) params.set("studyProgramId", studyProgramId);
    if (category) params.set("category", category);
    if (startYear) params.set("startYear", startYear);
    if (endYear) params.set("endYear", endYear);
    window.location.href = `/api/admin/export/excel?${params.toString()}`;
    toast.success(t("admin.reports.exportSuccess"));
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            value={studyProgramId}
            onChange={(e) => setStudyProgramId(e.target.value)}
          >
            <option value="">{t("common.allPrograms")}</option>
            {studyPrograms.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.code} — {locale === "en" ? sp.nameEn : sp.nameId}
              </option>
            ))}
          </Select>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">{t("common.allCategories")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`categories.${c}`)}
              </option>
            ))}
          </Select>
          <Select
            value={startYear}
            onChange={(e) => setStartYear(e.target.value)}
          >
            <option value="">{t("admin.reports.startYear")}</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>
          <Select value={endYear} onChange={(e) => setEndYear(e.target.value)}>
            <option value="">{t("admin.reports.endYear")}</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isInvalidYearRange}
            onClick={handleExportExcel}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {t("admin.reports.exportExcel")}
          </Button>
          <Button
            size="sm"
            disabled={isInvalidYearRange}
            onClick={() => window.print()}
          >
            <Printer className="h-3.5 w-3.5" />
            {t("admin.reports.printReport")}
          </Button>
        </div>
      </div>

      {isInvalidYearRange && (
        <div className="no-print rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {t("admin.reports.invalidYearRange")}
        </div>
      )}

      {/* Print-only Header */}
      <div className="print-only border-b border-zinc-900 pb-2">
        <p className="text-xs font-semibold tracking-wider text-[#09090B]">
          {t("admin.reports.printHeader")}
        </p>
      </div>

      {loading || !report ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : (
        <>
          <Card className="print-card">
            <CardHeader className="border-b border-zinc-100 pb-3">
              <CardTitle className="text-sm">
                {t("admin.reports.summaryByProgram")}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-xs font-medium text-[#71717A]">
                      <th className="px-4 py-2.5">{t("common.studyProgram")}</th>
                      <th className="px-4 py-2.5 text-right">
                        {t("admin.stats.totalAchievements")}
                      </th>
                      <th className="px-4 py-2.5 text-right">
                        {t("status.VERIFIED")}
                      </th>
                      <th className="px-4 py-2.5 text-right">
                        {t("status.PENDING")}
                      </th>
                      <th className="px-4 py-2.5 text-right">
                        {t("status.REJECTED")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {report.byStudyProgram.map((row) => (
                      <tr
                        key={row.studyProgram.id}
                        className="transition-colors hover:bg-[#FAFAFA]"
                      >
                        <td className="px-4 py-2.5 text-xs font-medium text-[#09090B]">
                          <span className="font-mono text-[#71717A]">
                            {row.studyProgram.code}
                          </span>{" "}
                          —{" "}
                          {locale === "en"
                            ? row.studyProgram.nameEn
                            : row.studyProgram.nameId}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-[#09090B]">
                          {row.total}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-emerald-700">
                          {row.verified}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-amber-700">
                          {row.pending}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-rose-700">
                          {row.rejected}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="print-card">
            <CardHeader className="border-b border-zinc-100 pb-3">
              <CardTitle className="text-sm">
                {t("admin.reports.detailList")}{" "}
                <span className="font-mono text-xs font-normal text-[#71717A]">
                  ({report.achievements.length})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {report.achievements.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#71717A]">
                  {t("common.noData")}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-[#FAFAFA] font-medium text-[#71717A]">
                        <th className="px-4 py-2.5">
                          {t("admin.reports.studentCol")}
                        </th>
                        <th className="px-4 py-2.5">
                          {t("admin.reports.programCol")}
                        </th>
                        <th className="px-4 py-2.5">
                          {t("admin.reports.achievementCol")}
                        </th>
                        <th className="px-4 py-2.5">
                          {t("admin.reports.categoryLevelCol")}
                        </th>
                        <th className="px-4 py-2.5">{t("common.year")}</th>
                        <th className="px-4 py-2.5">{t("common.status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {report.achievements.map((ach) => (
                        <tr
                          key={ach.id}
                          className="transition-colors hover:bg-[#FAFAFA]"
                        >
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-[#09090B]">
                              {ach.student.user.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#71717A]">
                              {ach.student.nim}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[#71717A]">
                            {ach.student.studyProgram.code}
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-[#09090B]">
                              {ach.title}
                            </p>
                            <p className="text-[11px] text-[#71717A]">
                              {ach.organizer}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-[#71717A]">
                            {t(`categories.${ach.category}`)} /{" "}
                            {t(`levels.${ach.level}`)}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[#09090B]">
                            {ach.year}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge
                              variant={
                                ach.status === "VERIFIED"
                                  ? "verified"
                                  : ach.status === "REJECTED"
                                    ? "rejected"
                                    : "pending"
                              }
                            >
                              {t(`status.${ach.status}`)}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
