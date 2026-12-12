"use client";

import * as React from "react";
import { Edit3, FileText, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { FilePreviewModal } from "@/components/ui/file-preview-modal";
import { useLanguage } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";
import { localizeOrganizationRole } from "@/lib/i18n-helpers";

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const ORG_ROLE_PRESETS = [
  { key: "KETUA", value: "Ketua" },
  { key: "WAKIL_KETUA", value: "Wakil Ketua" },
  { key: "SEKRETARIS", value: "Sekretaris" },
  { key: "BENDAHARA", value: "Bendahara" },
  { key: "KEPALA_DIVISI", value: "Kepala Divisi" },
  { key: "STAF_ANGGOTA", value: "Staf/Anggota" },
] as const;

const PRESET_VALUES = new Set<string>(ORG_ROLE_PRESETS.map((r) => r.value));

interface OrganizationItem {
  id: string;
  name: string;
  role: string;
  period: string;
  description: string | null;
  certificatePath: string | null;
  certificateName: string | null;
}

export function OrganizationsTab() {
  const { locale, t } = useLanguage();
  const toast = useToast();
  const [items, setItems] = React.useState<OrganizationItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OrganizationItem | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);

  const [name, setName] = React.useState("");
  const [roleChoice, setRoleChoice] = React.useState<string>("Ketua");
  const [customRole, setCustomRole] = React.useState("");
  const [period, setPeriod] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [certificateFile, setCertificateFile] = React.useState<File | null>(null);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/organizations", { cache: "no-store" });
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
    setName("");
    setRoleChoice("Ketua");
    setCustomRole("");
    setPeriod("");
    setDescription("");
    setCertificateFile(null);
    setModalOpen(true);
  };

  const openEdit = (item: OrganizationItem) => {
    setEditing(item);
    setName(item.name);
    if (PRESET_VALUES.has(item.role)) {
      setRoleChoice(item.role);
      setCustomRole("");
    } else {
      setRoleChoice("LAINNYA");
      setCustomRole(item.role);
    }
    setPeriod(item.period);
    setDescription(item.description ?? "");
    setCertificateFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const finalRole =
      roleChoice === "LAINNYA" ? customRole.trim() : roleChoice;
    if (finalRole.length < 2) {
      toast.error(t("common.required"));
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("name", name);
      fd.set("role", finalRole);
      fd.set("period", period);
      fd.set("description", description);
      if (certificateFile) fd.set("certificate", certificateFile);

      const url = editing
        ? `/api/organizations/${editing.id}`
        : "/api/organizations";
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
          ? t("dashboard.organizations.updateSuccess")
          : t("dashboard.organizations.createSuccess")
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
      const res = await fetch(`/api/organizations/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }
      toast.success(t("dashboard.organizations.deleteSuccess"));
      await fetchItems();
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
          {t("dashboard.organizations.title")}
        </h2>
        <Button size="sm" onClick={openAdd}>
          <Plus className="h-3.5 w-3.5" />
          {t("dashboard.organizations.addNew")}
        </Button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("dashboard.organizations.empty")}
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
                        {item.name}
                      </h3>
                      <p className="text-xs font-medium text-[#71717A]">
                        {localizeOrganizationRole(item.role, locale)}
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono">
                      {item.period}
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
                        setPreviewFile({ title: item.name, url: certUrl })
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
            ? t("dashboard.organizations.editTitle")
            : t("dashboard.organizations.addNew")
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.organizations.fieldName")}
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.organizations.fieldRole")}
              </label>
              <Select
                value={roleChoice}
                onChange={(e) => setRoleChoice(e.target.value)}
              >
                {ORG_ROLE_PRESETS.map((opt) => (
                  <option key={opt.key} value={opt.value}>
                    {t(`dashboard.organizations.roleOptions.${opt.key}`)}
                  </option>
                ))}
                <option value="LAINNYA">
                  {t("dashboard.organizations.roleOptions.LAINNYA")}
                </option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.organizations.fieldPeriod")}
              </label>
              <Input
                required
                className="font-mono"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
            </div>
          </div>

          {roleChoice === "LAINNYA" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.organizations.customRoleLabel")}
              </label>
              <Input
                required
                minLength={2}
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder={t("dashboard.organizations.customRolePlaceholder")}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.organizations.fieldDescription")}
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.organizations.fieldCertificate")}{" "}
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

interface TrainingItem {
  id: string;
  title: string;
  organizer: string;
  eventDate: string;
  certificatePath: string | null;
  certificateName: string | null;
}

export function TrainingsTab() {
  const { locale, t } = useLanguage();
  const toast = useToast();
  const todayStr = React.useMemo(() => getLocalTodayStr(), []);

  const [items, setItems] = React.useState<TrainingItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TrainingItem | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);

  const [title, setTitle] = React.useState("");
  const [organizer, setOrganizer] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [certificateFile, setCertificateFile] = React.useState<File | null>(null);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/trainings", { cache: "no-store" });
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
    setOrganizer("");
    setEventDate(todayStr);
    setCertificateFile(null);
    setModalOpen(true);
  };

  const openEdit = (item: TrainingItem) => {
    setEditing(item);
    setTitle(item.title);
    setOrganizer(item.organizer);
    setEventDate(item.eventDate.slice(0, 10));
    setCertificateFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (eventDate > todayStr) {
      toast.error(t("dashboard.trainings.futureDateError"));
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", title);
      fd.set("organizer", organizer);
      fd.set("eventDate", eventDate);
      if (certificateFile) fd.set("certificate", certificateFile);

      const url = editing ? `/api/trainings/${editing.id}` : "/api/trainings";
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
          ? t("dashboard.trainings.updateSuccess")
          : t("dashboard.trainings.createSuccess")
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
      const res = await fetch(`/api/trainings/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }
      toast.success(t("dashboard.trainings.deleteSuccess"));
      await fetchItems();
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
          {t("dashboard.trainings.title")}
        </h2>
        <Button size="sm" onClick={openAdd}>
          <Plus className="h-3.5 w-3.5" />
          {t("dashboard.trainings.addNew")}
        </Button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("dashboard.trainings.empty")}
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
                  <h3 className="text-sm font-semibold text-[#09090B]">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    {item.organizer} ·{" "}
                    <span className="font-mono">
                      {new Date(item.eventDate).toLocaleDateString(
                        locale === "en" ? "en-US" : "id-ID",
                        { day: "numeric", month: "short", year: "numeric" }
                      )}
                    </span>
                  </p>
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
            ? t("dashboard.trainings.editTitle")
            : t("dashboard.trainings.addNew")
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#09090B]">
              {t("dashboard.trainings.fieldTitle")}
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
                {t("dashboard.trainings.fieldOrganizer")}
              </label>
              <Input
                required
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#09090B]">
                {t("dashboard.trainings.fieldDate")}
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
              {t("dashboard.trainings.fieldCertificate")}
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
