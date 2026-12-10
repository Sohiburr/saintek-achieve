"use client";

import * as React from "react";
import { Edit3, FileText, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { FilePreviewModal } from "@/components/ui/file-preview-modal";
import { useLanguage } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface OtherActivityItem {
  id: string;
  title: string;
  role: string;
  organizer: string;
  eventDate: string;
  description: string | null;
  certificatePath: string | null;
  certificateName: string | null;
}

export function OtherActivitiesTab() {
  const { locale, t } = useLanguage();
  const toast = useToast();
  const todayStr = React.useMemo(() => getLocalTodayStr(), []);

  const [items, setItems] = React.useState<OtherActivityItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OtherActivityItem | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);

  const [title, setTitle] = React.useState("");
  const [role, setRole] = React.useState("");
  const [organizer, setOrganizer] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [certificateFile, setCertificateFile] = React.useState<File | null>(null);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/other-activities", { cache: "no-store" });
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

  const openAdd = () => {
    setEditing(null);
    setTitle("");
    setRole("");
    setOrganizer("");
    setEventDate(todayStr);
    setDescription("");
    setCertificateFile(null);
    setModalOpen(true);
  };

  const openEdit = (item: OtherActivityItem) => {
    setEditing(item);
    setTitle(item.title);
    setRole(item.role);
    setOrganizer(item.organizer);
    setEventDate(item.eventDate.slice(0, 10));
    setDescription(item.description ?? "");
    setCertificateFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (eventDate > todayStr) {
      toast.error(t("dashboard.otherActivities.futureDateError"));
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", title);
      fd.set("role", role);
      fd.set("organizer", organizer);
      fd.set("eventDate", eventDate);
      fd.set("description", description);
      if (certificateFile) fd.set("certificate", certificateFile);

      const url = editing
        ? `/api/other-activities/${editing.id}`
        : "/api/other-activities";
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
          ? t("dashboard.otherActivities.updateSuccess")
          : t("dashboard.otherActivities.createSuccess")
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
      const res = await fetch(`/api/other-activities/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }
      toast.success(t("dashboard.otherActivities.deleteSuccess"));
      await fetchItems();
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
          {t("dashboard.otherActivities.title")}
        </h2>
        <Button size="sm" onClick={openAdd}>
          <Plus className="h-3.5 w-3.5" />
          {t("dashboard.otherActivities.addNew")}
        </Button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("dashboard.otherActivities.empty")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {items.map((item) => {
            const certUrl = getFileUrl(item.certificatePath);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#09090B]">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        {item.role} · {item.organizer}
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono shrink-0">
                      {new Date(item.eventDate).toLocaleDateString(
                        locale === "en" ? "en-US" : "id-ID",
                        { day: "numeric", month: "short", year: "numeric" }
                      )}
                    </Badge>
                  </div>
                  {item.description && (
                    <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap justify-end gap-1.5 border-t border-zinc-100 pt-3">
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
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(item)}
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
            ? t("dashboard.otherActivities.editTitle")
            : t("dashboard.otherActivities.addNew")
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.otherActivities.fieldTitle")}
            </label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.otherActivities.fieldRole")}
              </label>
              <Input
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.otherActivities.fieldDate")}
              </label>
              <Input
                type="date"
                required
                max={todayStr}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.otherActivities.fieldOrganizer")}
            </label>
            <Input
              required
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.otherActivities.fieldDescription")}
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.otherActivities.fieldCertificate")}{" "}
              <span className="font-normal text-[#71717A]">
                ({t("common.optional")})
              </span>
            </label>
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setCertificateFile(e.target.files?.[0] ?? null)}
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
