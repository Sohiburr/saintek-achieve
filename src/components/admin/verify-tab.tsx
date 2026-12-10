"use client";

import * as React from "react";
import { Check, FileText, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { FilePreviewModal } from "@/components/ui/file-preview-modal";
import { useLanguage } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";

interface StudyProgram {
  id: string;
  code: string;
  nameId: string;
  nameEn: string;
}

interface AdminAchievementItem {
  id: string;
  title: string;
  category: string;
  level: string;
  organizer: string;
  eventDate: string;
  year: number;
  rank: string | null;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  adminNote: string | null;
  certificatePath: string | null;
  student: {
    nim: string;
    user: { name: string; email: string };
    studyProgram: StudyProgram;
  };
}

export function AdminVerifyTab({
  studyPrograms,
}: {
  studyPrograms: StudyProgram[];
}) {
  const { locale, t } = useLanguage();
  const toast = useToast();

  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [studyProgramId, setStudyProgramId] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [items, setItems] = React.useState<AdminAchievementItem[]>([]);
  const [pagination, setPagination] = React.useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = React.useState(true);

  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);
  const [rejectTarget, setRejectTarget] =
    React.useState<AdminAchievementItem | null>(null);
  const [adminNote, setAdminNote] = React.useState("");
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });
      if (debouncedQ) params.set("q", debouncedQ);
      if (statusFilter) params.set("status", statusFilter);
      if (studyProgramId) params.set("studyProgramId", studyProgramId);

      const res = await fetch(`/api/achievements?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setItems(json.data ?? []);
      setPagination({
        page: json.pagination?.page ?? 1,
        totalPages: Math.max(json.pagination?.totalPages ?? 1, 1),
        total: json.pagination?.total ?? 0,
      });
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, statusFilter, studyProgramId, toast, t]);

  React.useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleVerify = async (
    id: string,
    status: "VERIFIED" | "REJECTED",
    note?: string
  ) => {
    setSubmittingId(id);
    try {
      const res = await fetch(`/api/admin/achievements/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote: note || null }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setSubmittingId(null);
        return;
      }

      toast.success(
        status === "VERIFIED"
          ? t("admin.verify.approveSuccess")
          : t("admin.verify.rejectSuccess")
      );
      setRejectTarget(null);
      setAdminNote("");
      await fetchItems();
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Single-Row Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("admin.verify.searchPlaceholder")}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="sm:w-44"
        >
          <option value="">{t("common.allStatuses")}</option>
          <option value="PENDING">{t("status.PENDING")}</option>
          <option value="VERIFIED">{t("status.VERIFIED")}</option>
          <option value="REJECTED">{t("status.REJECTED")}</option>
        </Select>
        <Select
          value={studyProgramId}
          onChange={(e) => {
            setStudyProgramId(e.target.value);
            setPage(1);
          }}
          className="sm:w-52"
        >
          <option value="">{t("common.allPrograms")}</option>
          {studyPrograms.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.code} — {locale === "en" ? sp.nameEn : sp.nameId}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("admin.verify.empty")}
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
          {items.map((item) => {
            const certUrl = getFileUrl(item.certificatePath);
            const busy = submittingId === item.id;
            const dot =
              item.status === "VERIFIED"
                ? "bg-emerald-500"
                : item.status === "REJECTED"
                  ? "bg-rose-500"
                  : "bg-amber-500";

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-[#FAFAFA] lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        item.status === "VERIFIED"
                          ? "verified"
                          : item.status === "REJECTED"
                            ? "rejected"
                            : "pending"
                      }
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                      {t(`status.${item.status}`)}
                    </Badge>
                    <Badge variant="outline">
                      {t(`categories.${item.category}`)}
                    </Badge>
                    <Badge variant="outline">
                      {t(`levels.${item.level}`)}
                    </Badge>
                    <span className="font-mono text-xs text-[#71717A]">
                      {item.year}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#09090B]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#71717A]">
                    <span className="font-medium text-[#09090B]">
                      {item.student.user.name}
                    </span>{" "}
                    <span className="font-mono">
                      ({item.student.nim} · {item.student.studyProgram.code})
                    </span>{" "}
                    · {item.organizer}
                    {item.rank ? ` · ${item.rank}` : ""}
                  </p>
                  {item.adminNote && (
                    <p className="text-xs text-amber-700">
                      {t("dashboard.achievements.adminNote")}: {item.adminNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                  {certUrl && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPreviewFile({ title: item.title, url: certUrl })
                      }
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {t("common.preview")}
                    </Button>
                  )}
                  <Button
                    variant="emerald"
                    size="sm"
                    disabled={busy}
                    onClick={() => handleVerify(item.id, "VERIFIED")}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t("admin.verify.approve")}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      setRejectTarget(item);
                      setAdminNote(item.adminNote ?? "");
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    {t("admin.verify.reject")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
        <p className="font-mono text-xs text-[#71717A]">
          {t("common.pageOf", {
            page: pagination.page,
            totalPages: pagination.totalPages,
          })}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t("common.prev")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {t("common.next")}
          </Button>
        </div>
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={t("admin.verify.rejectModalTitle")}
        description={rejectTarget?.title}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (rejectTarget) {
              handleVerify(rejectTarget.id, "REJECTED", adminNote);
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("admin.verify.rejectNoteLabel")}
            </label>
            <Textarea
              required
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder={t("admin.verify.rejectNotePlaceholder")}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-zinc-200 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRejectTarget(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              disabled={Boolean(submittingId)}
            >
              {t("admin.verify.reject")}
            </Button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.title ?? ""}
        fileUrl={previewFile?.url ?? null}
      />
    </div>
  );
}
