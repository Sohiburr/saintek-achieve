"use client";

import * as React from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";
import { AdminStatsTab } from "@/components/admin/stats-tab";
import { AdminVerifyTab } from "@/components/admin/verify-tab";
import { AdminReportsTab } from "@/components/admin/reports-tab";
import {
  AdminLogsTab,
  AdminUsersTab,
} from "@/components/admin/users-logs-tabs";
import { AdminProfileTab } from "@/components/admin/profile-tab";

type AdminTab = "stats" | "verify" | "reports" | "logs" | "users" | "profile";

interface StudyProgram {
  id: string;
  code: string;
  nameId: string;
  nameEn: string;
}

export default function AdminPanelPage() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = React.useState<AdminTab>("stats");
  const [studyPrograms, setStudyPrograms] = React.useState<StudyProgram[]>([]);

  React.useEffect(() => {
    fetch("/api/study-programs")
      .then((r) => r.json())
      .then((json) => setStudyPrograms(json.data ?? []))
      .catch(() => {});
  }, []);

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "stats", label: t("admin.tabs.stats") },
    { id: "verify", label: t("admin.tabs.verify") },
    { id: "reports", label: t("admin.tabs.reports") },
    { id: "logs", label: t("admin.tabs.logs") },
    { id: "users", label: t("admin.tabs.users") },
    { id: "profile", label: t("admin.tabs.profile") },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="no-print mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#09090B]">
          {t("admin.title")}
        </h1>
        <p className="mt-1 text-sm text-[#71717A]">{t("admin.subtitle")}</p>
      </div>

      {/* Vercel-style Underline Tabs */}
      <div className="no-print mb-6 flex gap-6 overflow-x-auto border-b border-zinc-200">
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

      {activeTab === "stats" && <AdminStatsTab />}
      {activeTab === "verify" && (
        <AdminVerifyTab studyPrograms={studyPrograms} />
      )}
      {activeTab === "reports" && (
        <AdminReportsTab studyPrograms={studyPrograms} />
      )}
      {activeTab === "logs" && <AdminLogsTab />}
      {activeTab === "users" && <AdminUsersTab />}
      {activeTab === "profile" && <AdminProfileTab />}
    </main>
  );
}
