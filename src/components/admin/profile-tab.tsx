"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";

export function AdminProfileTab() {
  const { t } = useLanguage();
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [name, setName] = React.useState(user?.name ?? "");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (newPassword && newPassword !== confirmNewPassword) {
      toast.error(t("admin.profile.passwordMismatch"));
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = { name };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
        payload.confirmNewPassword = confirmNewPassword;
      }

      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setSaving(false);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      await refreshUser();
      toast.success(t("admin.profile.saveSuccess"));
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <Card>
        <CardHeader className="border-b border-zinc-200">
          <CardTitle>{t("admin.profile.title")}</CardTitle>
          <CardDescription>{t("admin.profile.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          {/* Account Info Summary */}
          <div className="mb-6 grid grid-cols-1 gap-3 rounded-md border border-zinc-200 bg-[#FAFAFA] p-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                {t("admin.profile.emailLabel")}
              </p>
              <p className="mt-1 font-mono text-xs text-[#09090B]">
                {user?.email ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                {t("admin.profile.roleLabel")}
              </p>
              <div className="mt-1">
                <Badge variant="verified">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {t(`roles.${user?.role ?? "ADMIN"}`)}
                </Badge>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-name"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("admin.profile.nameLabel")}
              </label>
              <Input
                id="admin-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="border-t border-zinc-200 pt-5">
              <h3 className="text-sm font-semibold tracking-tight text-[#09090B]">
                {t("admin.profile.passwordSectionTitle")}
              </h3>
              <p className="mt-0.5 text-xs text-[#71717A]">
                {t("admin.profile.passwordSectionHint")}
              </p>

              <div className="mt-4 space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-current-pw"
                    className="text-xs font-medium text-[#09090B]"
                  >
                    {t("admin.profile.currentPassword")}
                  </label>
                  <Input
                    id="admin-current-pw"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={saving}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-new-pw"
                      className="text-xs font-medium text-[#09090B]"
                    >
                      {t("admin.profile.newPassword")}
                    </label>
                    <Input
                      id="admin-new-pw"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-confirm-pw"
                      className="text-xs font-medium text-[#09090B]"
                    >
                      {t("admin.profile.confirmNewPassword")}
                    </label>
                    <Input
                      id="admin-confirm-pw"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-zinc-200 pt-4">
              <Button type="submit" disabled={saving}>
                <Save className="h-3.5 w-3.5" />
                {saving ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
