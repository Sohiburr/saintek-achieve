"use client";

import * as React from "react";
import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  localizeActivityDescription,
  localizeEntityType,
} from "@/lib/i18n-helpers";

interface AdminLogRow {
  id: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "VERIFY" | "REJECT";
  entityType: string;
  description: string;
  createdAt: string;
  user: { id: string; name: string; email: string; role: string };
}

export function AdminLogsTab() {
  const { locale, t } = useLanguage();
  const [logs, setLogs] = React.useState<AdminLogRow[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/activity-logs?page=${page}&limit=20`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        setLogs(json.data ?? []);
        setTotalPages(Math.max(json.pagination?.totalPages ?? 1, 1));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="space-y-4">
      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("common.noData")}
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-2 p-4 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      log.action === "VERIFY"
                        ? "verified"
                        : log.action === "REJECT" || log.action === "DELETE"
                          ? "rejected"
                          : "default"
                    }
                  >
                    {t(`actionsLog.${log.action}`)}
                  </Badge>
                  <span className="text-xs font-medium text-[#09090B]">
                    {log.user.name}
                  </span>
                  <span className="font-mono text-xs text-[#71717A]">
                    · {localizeEntityType(log.entityType, locale)}
                  </span>
                </div>
                <p className="text-sm text-[#09090B]">
                  {localizeActivityDescription(log.description, locale)}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-[#71717A]">
                {new Date(log.createdAt).toLocaleString(
                  locale === "en" ? "en-US" : "id-ID",
                  { dateStyle: "medium", timeStyle: "short" }
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
        <p className="font-mono text-xs text-[#71717A]">
          {t("common.pageOf", { page, totalPages })}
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
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {t("common.next")}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "STUDENT";
  studentProfile: {
    nim: string;
    studyProgram: { code: string; nameId: string; nameEn: string };
    _count: { achievements: number };
  } | null;
}

export function AdminUsersTab() {
  const { locale, t } = useLanguage();
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("");
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchUsers = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (debouncedQ) params.set("q", debouncedQ);
      if (roleFilter) params.set("role", roleFilter);

      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setUsers(json.data ?? []);
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, roleFilter, toast, t]);

  React.useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleChangeRole = async (id: string, role: "ADMIN" | "STUDENT") => {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, role }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setBusyId(null);
        return;
      }
      toast.success(t("admin.users.updateSuccess"));
      await fetchUsers();
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!window.confirm(t("common.confirmDelete"))) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setBusyId(null);
        return;
      }
      toast.success(t("admin.users.deleteSuccess"));
      await fetchUsers();
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("admin.users.searchPlaceholder")}
            className="pl-9"
          />
        </div>
        <Select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="sm:w-44"
        >
          <option value="">{t("common.all")}</option>
          <option value="ADMIN">{t("roles.ADMIN")}</option>
          <option value="STUDENT">{t("roles.STUDENT")}</option>
        </Select>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#71717A]">
          {t("common.loading")}
        </p>
      ) : users.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
          {t("common.noData")}
        </div>
      ) : (
        <>
          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto rounded-lg border border-zinc-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-xs font-medium text-[#71717A]">
                  <th className="px-4 py-2.5">{t("admin.users.nameCol")}</th>
                  <th className="px-4 py-2.5">{t("admin.users.programCol")}</th>
                  <th className="px-4 py-2.5 text-right">
                    {t("admin.users.achievementsCol")}
                  </th>
                  <th className="px-4 py-2.5">{t("admin.users.roleCol")}</th>
                  <th className="px-4 py-2.5 text-right">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const busy = busyId === u.id;
                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-[#FAFAFA]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#09090B]">
                            {u.name}
                          </span>
                          {isSelf && (
                            <Badge variant="verified">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              {t("admin.users.selfAccount")}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-[#71717A]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#71717A]">
                        {u.studentProfile ? (
                          <>
                            <p className="font-medium text-[#09090B]">
                              <span className="font-mono">
                                {u.studentProfile.studyProgram.code}
                              </span>{" "}
                              —{" "}
                              {locale === "en"
                                ? u.studentProfile.studyProgram.nameEn
                                : u.studentProfile.studyProgram.nameId}
                            </p>
                            <p className="font-mono text-[11px] text-[#71717A]">
                              {u.studentProfile.nim}
                            </p>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#09090B]">
                        {u.studentProfile?._count.achievements ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={u.role}
                          disabled={isSelf || busy}
                          onChange={(e) =>
                            handleChangeRole(
                              u.id,
                              e.target.value as "ADMIN" | "STUDENT"
                            )
                          }
                          className="h-8 w-32 text-xs"
                        >
                          <option value="STUDENT">{t("roles.STUDENT")}</option>
                          <option value="ADMIN">{t("roles.ADMIN")}</option>
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="destructive"
                          size="icon"
                          disabled={isSelf || busy}
                          onClick={() => handleDeleteUser(u.id)}
                          aria-label={t("common.delete")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View (< md) */}
          <div className="space-y-2.5 md:hidden">
            {users.map((u) => {
              const isSelf = currentUser?.id === u.id;
              const busy = busyId === u.id;
              return (
                <div
                  key={u.id}
                  className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-semibold text-[#09090B]">
                          {u.name}
                        </h3>
                        {isSelf && (
                          <Badge variant="verified">
                            {t("admin.users.selfAccount")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-[#71717A]">{u.email}</p>
                    </div>
                    <Badge variant="outline">{t(`roles.${u.role}`)}</Badge>
                  </div>

                  {u.studentProfile && (
                    <div className="rounded-md border border-zinc-200 bg-[#FAFAFA] px-3 py-2 text-xs text-[#71717A]">
                      <p className="font-medium text-[#09090B]">
                        <span className="font-mono">
                          {u.studentProfile.studyProgram.code}
                        </span>{" "}
                        —{" "}
                        {locale === "en"
                          ? u.studentProfile.studyProgram.nameEn
                          : u.studentProfile.studyProgram.nameId}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px]">
                        NIM: {u.studentProfile.nim} ·{" "}
                        {t("admin.users.achievementsCol")}:{" "}
                        {u.studentProfile._count.achievements}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Select
                      value={u.role}
                      disabled={isSelf || busy}
                      onChange={(e) =>
                        handleChangeRole(
                          u.id,
                          e.target.value as "ADMIN" | "STUDENT"
                        )
                      }
                      className="h-9 flex-1 text-xs"
                    >
                      <option value="STUDENT">{t("roles.STUDENT")}</option>
                      <option value="ADMIN">{t("roles.ADMIN")}</option>
                    </Select>
                    <Button
                      variant="destructive"
                      size="icon"
                      disabled={isSelf || busy}
                      onClick={() => handleDeleteUser(u.id)}
                      aria-label={t("common.delete")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
