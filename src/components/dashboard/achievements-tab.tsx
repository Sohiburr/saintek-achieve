"use client";

import * as React from "react";
import { Edit3, FileText, Image as ImageIcon, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { FilePreviewModal } from "@/components/ui/file-preview-modal";
import { useLanguage } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";

const CATEGORIES = [
  "AKADEMIK",
  "NONAKADEMIK",
  "PENELITIAN",
  "KOMPETISI",
  "ORGANISASI",
  "PELATIHAN",
  "PENGABDIAN_MASYARAKAT",
] as const;

const LEVELS = ["LOKAL", "REGIONAL", "NASIONAL", "INTERNASIONAL"] as const;

interface AchievementRecord {
  id: string;
  title: string;
  category: string;
  level: string;
  organizer: string;
  eventDate: string;
  year: number;
  rank: string | null;
  description: string | null;
  certificatePath: string | null;
  certificateName: string | null;
  photoPath: string | null;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  adminNote: string | null;
}

export function AchievementsTab() {
  const { locale, t } = useLanguage();
  const toast = useToast();

  const [items, setItems] = React.useState<AchievementRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AchievementRecord | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);

  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<string>("KOMPETISI");
  const [level, setLevel] = React.useState<string>("NASIONAL");
  const [organizer, setOrganizer] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [rank, setRank] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [certificateFile, setCertificateFile] = React.useState<File | null>(null);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/achievements?mine=true&limit=50", {
        cache: "no-store",
      });
      const json = await res.json();
      setItems(json.data ?? []);
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [toast, t]);

  React.useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle("");
    setCategory("KOMPETISI");
    setLevel("NASIONAL");
    setOrganizer("");
    setEventDate(new Date().toISOString().slice(0, 10));
    setRank("");
    setDescription("");
    setCertificateFile(null);
    setPhotoFile(null);
    setModalOpen(true);
  };

  const openEditModal = (item: AchievementRecord) => {
    setEditing(item);
    setTitle(item.title);
    setCategory(item.category);
    setLevel(item.level);
    setOrganizer(item.organizer);
    setEventDate(item.eventDate.slice(0, 10));
    setRank(item.rank ?? "");
    setDescription(item.description ?? "");
    setCertificateFile(null);
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const fd = new FormData();
      fd.set("title", title);
      fd.set("category", category);
      fd.set("level", level);
      fd.set("organizer", organizer);
      fd.set("eventDate", eventDate);
      fd.set("rank", rank);
      fd.set("description", description);
      if (certificateFile) fd.set("certificate", certificateFile);
      if (photoFile) fd.set("photo", photoFile);

      const url = editing
        ? `/api/achievements/${editing.id}`
        : "/api/achievements";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, { method, body: fd });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setSaving(false);
        return;
      }

      toast.success(
        editing
          ? t("dashboard.achievements.updateSuccess")
          : t("dashboard.achievements.createSuccess")
      );
      setModalOpen(false);
      await fetchItems();
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t("common.confirmDelete"))) return;
    try {
      const res = await fetch(`/api/achievements/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }
      toast.success(t("dashboard.achievements.deleteSuccess"));
      await fetchItems();
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  };

  const statusMeta = (status: AchievementRecord["status"]) => {
    if (status === "VERIFIED")
      return { variant: "verified" as const, dot: "bg-emerald-500" };
    if (status === "REJECTED")
      return { variant: "rejected" as const, dot: "bg-rose-500" };
    return { variant: "pending" as const, dot: "bg-amber-500" };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
          {t("dashboard.achievements.title")}
        </h2>
        <Button size="sm" onClick={openCreateModal}>
          <Plus className="h-3.5 w-3.5" />
          {t("dashboard.achievements.addNew")}
        </Button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("dashboard.achievements.empty")}
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
          {items.map((item) => {
            const certUrl = getFileUrl(item.certificatePath);
            const photoUrl = getFileUrl(item.photoPath);
            const st = statusMeta(item.status);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-start"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={st.variant}>
                      <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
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
                    {item.organizer}
                    {item.rank ? ` · ${item.rank}` : ""} ·{" "}
                    <span className="font-mono">
                      {new Date(item.eventDate).toLocaleDateString(
                        locale === "en" ? "en-US" : "id-ID",
                        { day: "numeric", month: "short", year: "numeric" }
                      )}
                    </span>
                  </p>
                  {item.description && (
                    <p className="text-xs leading-relaxed text-[#71717A]">
                      {item.description}
                    </p>
                  )}
                  {item.adminNote && (
                    <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <span className="font-semibold">
                        {t("dashboard.achievements.adminNote")}:{" "}
                      </span>
                      {item.adminNote}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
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
                  {photoUrl && (
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        setPreviewFile({ title: item.title, url: photoUrl })
                      }
                      aria-label={t("portfolio.viewPhoto")}
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(item)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {t("common.edit")}
                  </Button>
                  <Button
                    variant="destructive"
                    size="icon"
                    onClick={() => handleDelete(item.id)}
                    aria-label={t("common.delete")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? t("dashboard.achievements.editTitle")
            : t("dashboard.achievements.addNew")
        }
        className="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.achievements.fieldTitle")}
            </label>
            <Input
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("common.category")}
              </label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`categories.${c}`)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("common.level")}
              </label>
              <Select value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {t(`levels.${l}`)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.achievements.fieldOrganizer")}
              </label>
              <Input
                required
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.achievements.fieldDate")}
              </label>
              <Input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.achievements.fieldRank")}{" "}
              <span className="font-normal text-[#71717A]">
                ({t("common.optional")})
              </span>
            </label>
            <Input value={rank} onChange={(e) => setRank(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.achievements.fieldDescription")}
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.achievements.fieldCertificate")}
            </label>
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setCertificateFile(e.target.files?.[0] ?? null)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.achievements.fieldPhoto")}
            </label>
            <Input
              type="file"
              accept=".jpg,.jpeg,.png"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-zinc-200 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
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
