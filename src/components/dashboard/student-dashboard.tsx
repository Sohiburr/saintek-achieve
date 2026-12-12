"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, CheckCheck, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";
import {
  localizeActivityDescription,
  localizeEntityType,
  localizeFaculty,
  localizeNotification,
} from "@/lib/i18n-helpers";
import { cn } from "@/lib/utils";
import { AchievementsTab } from "@/components/dashboard/achievements-tab";
import {
  OrganizationsTab,
  TrainingsTab,
} from "@/components/dashboard/orgs-trainings-tabs";
import { OtherActivitiesTab } from "@/components/dashboard/other-activities-tab";

type DashboardTab =
  | "profile"
  | "achievements"
  | "organizations"
  | "trainings"
  | "otherActivities"
  | "bookmarks"
  | "notifications"
  | "logs";

interface StudyProgram {
  id: string;
  code: string;
  nameId: string;
  nameEn: string;
}

interface BookmarkRow {
  id: string;
  studentProfileId: string;
  studentProfile: {
    id: string;
    nim: string;
    avatarPath: string | null;
    user: { name: string };
    studyProgram: StudyProgram;
    verifiedAchievementCount: number;
  };
}

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: "VERIFIED" | "REJECTED" | "INFO";
  isRead: boolean;
  createdAt: string;
}

interface ActivityLogRow {
  id: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "VERIFY" | "REJECT";
  entityType: string;
  description: string;
  createdAt: string;
}

export function StudentDashboardClient() {
  const searchParams = useSearchParams();
  const { locale, t } = useLanguage();
  const { user, refreshUser, refreshUnreadCount } = useAuth();
  const toast = useToast();

  const tabFromQuery = searchParams.get("tab") as DashboardTab | null;
  const [activeTab, setActiveTab] = React.useState<DashboardTab>(
    tabFromQuery &&
      [
        "profile",
        "achievements",
        "organizations",
        "trainings",
        "otherActivities",
        "bookmarks",
        "notifications",
        "logs",
      ].includes(tabFromQuery)
      ? tabFromQuery
      : "profile"
  );

  React.useEffect(() => {
    if (
      tabFromQuery &&
      [
        "profile",
        "achievements",
        "organizations",
        "trainings",
        "otherActivities",
        "bookmarks",
        "notifications",
        "logs",
      ].includes(tabFromQuery)
    ) {
      setActiveTab(tabFromQuery);
    }
  }, [tabFromQuery]);

  const [studyPrograms, setStudyPrograms] = React.useState<StudyProgram[]>([]);
  const [name, setName] = React.useState(user?.name ?? "");
  const [nim, setNim] = React.useState(user?.studentProfile?.nim ?? "");
  const [studyProgramId, setStudyProgramId] = React.useState(
    user?.studentProfile?.studyProgramId ?? ""
  );
  const [phone, setPhone] = React.useState(user?.studentProfile?.phone ?? "");
  const [bio, setBio] = React.useState(user?.studentProfile?.bio ?? "");
  const [portfolioSlug, setPortfolioSlug] = React.useState(
    user?.studentProfile?.portfolioSlug ?? ""
  );
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [bookmarks, setBookmarks] = React.useState<BookmarkRow[]>([]);
  const [notifications, setNotifications] = React.useState<NotificationRow[]>([]);
  const [logs, setLogs] = React.useState<ActivityLogRow[]>([]);

  React.useEffect(() => {
    fetch("/api/study-programs")
      .then((r) => r.json())
      .then((json) => setStudyPrograms(json.data ?? []))
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    if (!user) return;
    setName(user.name);
    if (user.studentProfile) {
      setNim(user.studentProfile.nim);
      setStudyProgramId(user.studentProfile.studyProgramId);
      setPhone(user.studentProfile.phone ?? "");
      setBio(user.studentProfile.bio ?? "");
      setPortfolioSlug(user.studentProfile.portfolioSlug);
    }
  }, [user]);

  const fetchBookmarks = React.useCallback(async () => {
    const res = await fetch("/api/bookmarks", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setBookmarks(json.data ?? []);
    }
  }, []);

  const fetchNotifications = React.useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setNotifications(json.data ?? []);
    }
  }, []);

  const fetchLogs = React.useCallback(async () => {
    const res = await fetch("/api/activity-logs?limit=30", {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setLogs(json.data ?? []);
    }
  }, []);

  React.useEffect(() => {
    if (activeTab === "bookmarks") fetchBookmarks();
    if (activeTab === "notifications") fetchNotifications();
    if (activeTab === "logs") fetchLogs();
  }, [activeTab, fetchBookmarks, fetchNotifications, fetchLogs]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const fd = new FormData();
      fd.set("name", name);
      if (nim) fd.set("nim", nim);
      if (studyProgramId) fd.set("studyProgramId", studyProgramId);
      fd.set("phone", phone);
      fd.set("bio", bio);
      if (portfolioSlug) fd.set("portfolioSlug", portfolioSlug);
      if (avatarFile) fd.set("avatar", avatarFile);

      const res = await fetch("/api/profile", { method: "PATCH", body: fd });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setSavingProfile(false);
        return;
      }

      setAvatarFile(null);
      await refreshUser();
      toast.success(t("dashboard.profile.saveSuccess"));
    } catch {
      toast.error(t("common.errorGeneric"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveBookmark = async (studentProfileId: string) => {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentProfileId }),
    });
    if (res.ok) {
      toast.success(t("portfolio.bookmarkRemoved"));
      await fetchBookmarks();
    }
  };

  const handleMarkAllRead = async () => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      toast.success(t("dashboard.notifications.markReadSuccess"));
      await fetchNotifications();
      await refreshUnreadCount();
    }
  };

  const tabs: Array<{ id: DashboardTab; label: string }> = [
    { id: "profile", label: t("dashboard.tabs.profile") },
    { id: "achievements", label: t("dashboard.tabs.achievements") },
    { id: "organizations", label: t("dashboard.tabs.organizations") },
    { id: "trainings", label: t("dashboard.tabs.trainings") },
    { id: "otherActivities", label: t("dashboard.tabs.otherActivities") },
    { id: "bookmarks", label: t("dashboard.tabs.bookmarks") },
    { id: "notifications", label: t("dashboard.tabs.notifications") },
    { id: "logs", label: t("dashboard.tabs.logs") },
  ];

  const currentAvatarUrl = getFileUrl(user?.studentProfile?.avatarPath);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Vercel-style Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#09090B]">
            {t("dashboard.title")}
          </h1>
          <p className="mt-1 text-sm text-[#71717A]">
            {t("dashboard.subtitle")}
          </p>
        </div>

        {user?.studentProfile && (
          <Link href={`/portfolio/${user.studentProfile.nim}`}>
            <Button variant="outline" size="sm">
              {t("dashboard.viewMyPortfolio")}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        )}
      </div>

      {/* Underline Tab Navigation */}
      <div className="mb-6 flex gap-6 overflow-x-auto border-b border-zinc-200">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "-mb-px shrink-0 border-b-2 pb-2.5 text-sm font-medium transition-colors cursor-pointer",
                active
                  ? "border-[#09090B] text-[#09090B]"
                  : "border-transparent text-[#71717A] hover:text-[#09090B]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "profile" && (
        <Card>
          <CardHeader className="border-b border-zinc-200">
            <CardTitle>{t("dashboard.profile.title")}</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {currentAvatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={currentAvatarUrl}
                    alt={name}
                    className="h-16 w-16 rounded-xl border border-zinc-200 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-zinc-200 bg-[#FAFAFA] font-mono text-base font-semibold text-[#09090B]">
                    {(name || "ST").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 space-y-1.5">
                  <label className="text-xs font-medium text-[#09090B]">
                    {t("dashboard.profile.avatarLabel")}
                  </label>
                  <Input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#09090B]">
                    {t("auth.name")}
                  </label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#09090B]">
                    {t("auth.email")}
                  </label>
                  <Input
                    type="email"
                    value={user?.email ?? ""}
                    disabled
                    readOnly
                    className="bg-[#FAFAFA] font-mono text-[#71717A]"
                  />
                </div>
              </div>

              {user?.studentProfile && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#09090B]">
                        {t("auth.nim")}
                      </label>
                      <Input
                        required
                        className="font-mono"
                        value={nim}
                        onChange={(e) => setNim(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#09090B]">
                        {t("dashboard.profile.faculty")}
                      </label>
                      <Input
                        value={localizeFaculty(
                          user.studentProfile.faculty,
                          locale
                        )}
                        disabled
                        readOnly
                        className="bg-[#FAFAFA] text-[#71717A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#09090B]">
                        {t("auth.studyProgram")}
                      </label>
                      <Select
                        value={studyProgramId}
                        onChange={(e) => setStudyProgramId(e.target.value)}
                      >
                        {studyPrograms.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.code} — {locale === "en" ? sp.nameEn : sp.nameId}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#09090B]">
                        {t("auth.phone")}
                      </label>
                      <Input
                        className="font-mono"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#09090B]">
                      {t("dashboard.profile.portfolioSlug")}
                    </label>
                    <Input
                      className="font-mono"
                      value={portfolioSlug}
                      onChange={(e) => setPortfolioSlug(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#09090B]">
                      {t("dashboard.profile.bio")}
                    </label>
                    <Textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder={t("dashboard.profile.bioPlaceholder")}
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end border-t border-zinc-200 pt-4">
                <Button type="submit" disabled={savingProfile}>
                  <Save className="h-3.5 w-3.5" />
                  {savingProfile ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "achievements" && <AchievementsTab />}
      {activeTab === "organizations" && <OrganizationsTab />}
      {activeTab === "trainings" && <TrainingsTab />}
      {activeTab === "otherActivities" && <OtherActivitiesTab />}

      {activeTab === "bookmarks" && (
        <div className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
            {t("dashboard.bookmarks.title")}
          </h2>
          {bookmarks.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
              {t("dashboard.bookmarks.empty")}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {bookmarks.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-zinc-200 bg-white p-4"
                >
                  <h3 className="text-sm font-semibold text-[#09090B]">
                    {b.studentProfile.user.name}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-[#71717A]">
                    {b.studentProfile.nim} · {b.studentProfile.studyProgram.code}
                  </p>
                  <div className="mt-2.5">
                    <Badge variant="verified">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {b.studentProfile.verifiedAchievementCount === 1
                        ? t("home.verifiedCountSingular", { count: 1 })
                        : t("home.verifiedCount", {
                            count: b.studentProfile.verifiedAchievementCount,
                          })}
                    </Badge>
                  </div>
                  <div className="mt-4 flex gap-2 border-t border-zinc-100 pt-3">
                    <Link
                      href={`/portfolio/${b.studentProfile.nim}`}
                      className="flex-1"
                    >
                      <Button variant="outline" size="sm" className="w-full">
                        {t("home.viewPortfolio")}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleRemoveBookmark(b.studentProfileId)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "notifications" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
              {t("dashboard.notifications.title")}
            </h2>
            {notifications.some((n) => !n.isRead) && (
              <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
                <CheckCheck className="h-3.5 w-3.5" />
                {t("dashboard.notifications.markAllRead")}
              </Button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
              {t("dashboard.notifications.empty")}
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
              {notifications.map((n) => {
                const localized = localizeNotification(
                  n.title,
                  n.message,
                  locale
                );
                return (
                  <div
                    key={n.id}
                    className={cn(
                      "flex items-start justify-between gap-4 p-4",
                      !n.isRead && "bg-[#FAFAFA]"
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {!n.isRead && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        )}
                        <h3 className="text-sm font-medium text-[#09090B]">
                          {localized.title}
                        </h3>
                      </div>
                      <p className="text-xs leading-relaxed text-[#71717A]">
                        {localized.message}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#71717A]">
                      {new Date(n.createdAt).toLocaleDateString(
                        locale === "en" ? "en-US" : "id-ID",
                        { day: "numeric", month: "short", year: "numeric" }
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "logs" && (
        <div className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-[#09090B]">
            {t("dashboard.logs.title")}
          </h2>
          {logs.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-12 text-center text-sm text-[#71717A]">
              {t("dashboard.logs.empty")}
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 p-4 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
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
                      <span className="font-mono text-xs text-[#71717A]">
                        {localizeEntityType(log.entityType, locale)}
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
        </div>
      )}
    </main>
  );
}
