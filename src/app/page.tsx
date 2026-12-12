"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  FileText,
  RotateCcw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FilePreviewModal } from "@/components/ui/file-preview-modal";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";
import { cn } from "@/lib/utils";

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

interface PortfolioItem {
  id: string;
  nim: string;
  bio: string | null;
  avatarPath: string | null;
  portfolioSlug: string;
  applauseCount: number;
  user: { id: string; name: string; email: string };
  studyProgram: StudyProgram;
  verifiedAchievementCount: number;
  organizationCount: number;
  trainingCount: number;
  isBookmarked: boolean;
}

interface AchievementItem {
  id: string;
  title: string;
  category: string;
  level: string;
  organizer: string;
  year: number;
  rank: string | null;
  description: string | null;
  certificatePath: string | null;
  photoPath: string | null;
  student: {
    nim: string;
    portfolioSlug: string;
    user: { name: string };
    studyProgram: StudyProgram;
  };
}

interface RankingItem {
  rank: number;
  studentProfileId: string;
  nim: string;
  portfolioSlug: string;
  avatarPath: string | null;
  name: string;
  studyProgram: StudyProgram;
  verifiedCount: number;
  internationalCount: number;
  nationalCount: number;
}

type HomeTab = "portfolios" | "achievements" | "ranking";

function HomePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useLanguage();
  const { user } = useAuth();
  const toast = useToast();

  const initialTabParam = searchParams.get("tab");
  const queryFromUrl = (searchParams.get("q") ?? "").trim();

  const [activeTab, setActiveTab] = React.useState<HomeTab>(
    initialTabParam === "achievements" || initialTabParam === "ranking"
      ? initialTabParam
      : "portfolios"
  );
  const [debouncedQuery, setDebouncedQuery] = React.useState(queryFromUrl);

  React.useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (
      tabParam === "portfolios" ||
      tabParam === "achievements" ||
      tabParam === "ranking"
    ) {
      setActiveTab(tabParam);
      setPage(1);
    }
    const qParam = (searchParams.get("q") ?? "").trim();
    setDebouncedQuery(qParam);
    setPage(1);
  }, [searchParams]);
  const [studyProgramId, setStudyProgramId] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [year, setYear] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [studyPrograms, setStudyPrograms] = React.useState<StudyProgram[]>([]);
  const [stats, setStats] = React.useState({
    totalStudents: 0,
    verifiedAchievements: 0,
  });

  const [portfolios, setPortfolios] = React.useState<PortfolioItem[]>([]);
  const [portfolioPagination, setPortfolioPagination] = React.useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  const [achievements, setAchievements] = React.useState<AchievementItem[]>([]);
  const [achievementPagination, setAchievementPagination] = React.useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  const [ranking, setRanking] = React.useState<RankingItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/study-programs").then((r) => r.json()),
      fetch("/api/stats").then((r) => r.json()),
    ])
      .then(([spJson, statsJson]) => {
        setStudyPrograms(spJson.data ?? []);
        if (statsJson.summary) {
          setStats({
            totalStudents: statsJson.summary.totalStudents ?? 0,
            verifiedAchievements: statsJson.summary.verifiedAchievements ?? 0,
          });
        }
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);

    async function loadData() {
      try {
        if (activeTab === "portfolios") {
          const params = new URLSearchParams({
            page: String(page),
            limit: "9",
          });
          if (debouncedQuery) params.set("q", debouncedQuery);
          if (studyProgramId) params.set("studyProgramId", studyProgramId);

          const res = await fetch(`/api/portfolios?${params.toString()}`);
          const json = await res.json();
          if (!cancelled) {
            setPortfolios(json.data ?? []);
            setPortfolioPagination({
              page: json.pagination?.page ?? 1,
              totalPages: Math.max(json.pagination?.totalPages ?? 1, 1),
              total: json.pagination?.total ?? 0,
            });
          }
        } else if (activeTab === "achievements") {
          const params = new URLSearchParams({
            page: String(page),
            limit: "9",
            status: "VERIFIED",
          });
          if (debouncedQuery) params.set("q", debouncedQuery);
          if (studyProgramId) params.set("studyProgramId", studyProgramId);
          if (category) params.set("category", category);
          if (year) params.set("year", year);

          const res = await fetch(`/api/achievements?${params.toString()}`);
          const json = await res.json();
          if (!cancelled) {
            setAchievements(json.data ?? []);
            setAchievementPagination({
              page: json.pagination?.page ?? 1,
              totalPages: Math.max(json.pagination?.totalPages ?? 1, 1),
              total: json.pagination?.total ?? 0,
            });
          }
        } else {
          const params = new URLSearchParams({ limit: "20" });
          if (studyProgramId) params.set("studyProgramId", studyProgramId);
          if (year) params.set("year", year);

          const res = await fetch(`/api/ranking?${params.toString()}`);
          const json = await res.json();
          if (!cancelled) {
            setRanking(json.data ?? []);
          }
        }
      } catch {
        // ignore transient error
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [activeTab, debouncedQuery, studyProgramId, category, year, page]);

  const handleResetFilters = () => {
    setDebouncedQuery("");
    setStudyProgramId("");
    setCategory("");
    setYear("");
    setPage(1);
    if (searchParams.get("q")) {
      router.replace(activeTab === "portfolios" ? "/" : `/?tab=${activeTab}`, {
        scroll: false,
      });
    }
  };

  const handleToggleBookmark = async (studentProfileId: string) => {
    if (!user) {
      toast.info(t("portfolio.bookmarkLoginRequired"));
      return;
    }
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentProfileId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }
      setPortfolios((prev) =>
        prev.map((item) =>
          item.id === studentProfileId
            ? { ...item, isBookmarked: Boolean(json.bookmarked) }
            : item
        )
      );
      toast.success(
        json.bookmarked
          ? t("portfolio.bookmarkAdded")
          : t("portfolio.bookmarkRemoved")
      );
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  };

  const years = [2026, 2025, 2024, 2023, 2022, 2021];
  const hasFilters = Boolean(debouncedQuery || studyProgramId || category || year);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Compact Editorial Header */}
      <section className="pb-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-wider text-[#71717A]">
              {t("home.heroBadge")}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#09090B] sm:text-3xl">
              {t("home.heroTitle")}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-5 border-t border-zinc-200 pt-3 md:border-t-0 md:pt-0">
            <div>
              <span className="font-mono text-lg font-semibold text-[#09090B]">
                {stats.totalStudents}
              </span>
              <p className="text-[11px] text-[#71717A]">
                {t("home.statStudents")}
              </p>
            </div>
            <div className="h-7 w-px bg-zinc-200" />
            <div>
              <span className="font-mono text-lg font-semibold text-[#09090B]">
                {stats.verifiedAchievements}
              </span>
              <p className="text-[11px] text-[#71717A]">
                {t("home.statVerified")}
              </p>
            </div>
            <div className="h-7 w-px bg-zinc-200" />
            <div>
              <span className="font-mono text-lg font-semibold text-[#09090B]">
                {studyPrograms.length || 8}
              </span>
              <p className="text-[11px] text-[#71717A]">
                {t("home.statPrograms")}
              </p>
            </div>
          </div>
        </div>

        {/* Single-Row Filter Controls (Search Bar lives in top Navbar) */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Select
            value={studyProgramId}
            onChange={(e) => {
              setStudyProgramId(e.target.value);
              setPage(1);
            }}
            aria-label={t("common.studyProgram")}
            className="w-full sm:w-52"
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
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
              if (e.target.value && activeTab === "portfolios") {
                setActiveTab("achievements");
              }
            }}
            aria-label={t("common.category")}
            className="w-full sm:w-48"
          >
            <option value="">{t("common.allCategories")}</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t(`categories.${cat}`)}
              </option>
            ))}
          </Select>

          <Select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            aria-label={t("common.year")}
            className="w-full sm:w-36"
          >
            <option value="">{t("common.allYears")}</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>

          {debouncedQuery && (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-200 bg-[#FAFAFA] px-2.5 text-xs text-[#09090B]">
              <span className="font-mono">&quot;{debouncedQuery}&quot;</span>
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[#71717A] hover:text-[#09090B] cursor-pointer"
                aria-label={t("common.reset")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}

          {hasFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="h-9"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("common.reset")}
            </Button>
          )}
        </div>
      </section>

      {/* Underline Tab Navigation (Vercel style) */}
      <div className="flex gap-6 overflow-x-auto border-b border-zinc-200">
        {(
          [
            { id: "portfolios", label: t("home.tabPortfolios") },
            { id: "achievements", label: t("home.tabAchievements") },
            { id: "ranking", label: t("home.tabRanking") },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              className={cn(
                "-mb-px shrink-0 border-b-2 pb-2.5 text-sm font-medium transition-colors cursor-pointer",
                isActive
                  ? "border-[#09090B] text-[#09090B]"
                  : "border-transparent text-[#71717A] hover:text-[#09090B]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="mt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-lg border border-zinc-200 bg-[#FAFAFA]"
              />
            ))}
          </div>
        ) : activeTab === "portfolios" ? (
          portfolios.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-14 text-center text-sm text-[#71717A]">
              {t("home.emptyDirectory")}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {portfolios.map((item) => {
                  const avatarUrl = getFileUrl(item.avatarPath);
                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {avatarUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={avatarUrl}
                                alt={item.user.name}
                                className="h-10 w-10 rounded-full border border-zinc-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-[#FAFAFA] font-mono text-xs font-semibold text-[#09090B]">
                                {item.user.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <h3 className="text-sm font-semibold tracking-tight text-[#09090B]">
                                {item.user.name}
                              </h3>
                              <p className="font-mono text-xs text-[#71717A]">
                                {item.nim}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(item.id)}
                            className={cn(
                              "rounded-md p-1.5 transition-colors cursor-pointer",
                              item.isBookmarked
                                ? "text-[#09090B]"
                                : "text-zinc-400 hover:bg-zinc-100 hover:text-[#09090B]"
                            )}
                            aria-label={t("portfolio.bookmarkButton")}
                          >
                            <Bookmark
                              className={cn(
                                "h-4 w-4",
                                item.isBookmarked && "fill-current"
                              )}
                            />
                          </button>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                          <Badge>
                            <span className="font-mono font-semibold">
                              {item.studyProgram.code}
                            </span>
                            <span className="text-[#71717A]">
                              {locale === "en"
                                ? item.studyProgram.nameEn
                                : item.studyProgram.nameId}
                            </span>
                          </Badge>
                          <Badge variant="verified">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            <span className="font-mono">
                              {item.verifiedAchievementCount}
                            </span>
                          </Badge>
                          <Badge
                            variant="outline"
                            title={t("portfolio.applauseCountLabel", {
                              count: item.applauseCount ?? 0,
                            })}
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-3 w-3 text-[#71717A]"
                              aria-hidden="true"
                            >
                              <path d="M11 4.5 13 2l1.5 2.5" />
                              <path d="M7.8 14.2 5.2 11.6a1.5 1.5 0 0 1 2.1-2.1l2.4 2.4" />
                              <path d="M9.7 11.9 7.6 9.8a1.5 1.5 0 0 1 2.1-2.1l3.1 3.1" />
                              <path d="m12.8 10.8-1.5-1.5a1.5 1.5 0 0 1 2.1-2.1l4.3 4.3a5.5 5.5 0 0 1-7.8 7.8l-3.9-3.9a1.5 1.5 0 0 1 2.1-2.1l1.2 1.2" />
                            </svg>
                            <span className="font-mono">
                              {item.applauseCount ?? 0}
                            </span>
                          </Badge>
                        </div>

                        {item.bio && (
                          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#71717A]">
                            {item.bio}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                        <span className="text-[11px] text-[#71717A]">
                          {item.verifiedAchievementCount === 1
                            ? t("home.verifiedCountSingular", { count: 1 })
                            : t("home.verifiedCount", {
                                count: item.verifiedAchievementCount,
                              })}
                        </span>
                        <Link
                          href={`/portfolio/${item.nim}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#09090B] hover:underline underline-offset-4"
                        >
                          {t("home.viewPortfolio")}
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#71717A] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
                <p className="font-mono text-xs text-[#71717A]">
                  {t("common.pageOf", {
                    page: portfolioPagination.page,
                    totalPages: portfolioPagination.totalPages,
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
                    disabled={page >= portfolioPagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t("common.next")}
                  </Button>
                </div>
              </div>
            </>
          )
        ) : activeTab === "achievements" ? (
          achievements.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-[#FAFAFA] py-14 text-center text-sm text-[#71717A]">
              {t("home.emptyAchievements")}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {achievements.map((ach) => {
                  const certUrl = getFileUrl(ach.certificatePath);
                  return (
                    <article
                      key={ach.id}
                      className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="verified">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              {t(`categories.${ach.category}`)}
                            </Badge>
                            <Badge variant="outline">
                              {t(`levels.${ach.level}`)}
                            </Badge>
                          </div>
                          <span className="font-mono text-xs text-[#71717A]">
                            {ach.year}
                          </span>
                        </div>

                        <h3 className="mt-3 text-sm font-semibold leading-snug tracking-tight text-[#09090B]">
                          {ach.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#71717A]">
                          {ach.organizer}
                          {ach.rank ? ` · ${ach.rank}` : ""}
                        </p>

                        <div className="mt-3.5 rounded-md border border-zinc-200 bg-[#FAFAFA] px-3 py-2 text-xs">
                          <Link
                            href={`/portfolio/${ach.student.nim}`}
                            className="font-medium text-[#09090B] hover:underline underline-offset-4"
                          >
                            {ach.student.user.name}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">
                            {ach.student.nim} · {ach.student.studyProgram.code}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                        <Link
                          href={`/portfolio/${ach.student.nim}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#09090B] hover:underline underline-offset-4"
                        >
                          {t("home.viewPortfolio")}
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#71717A]" />
                        </Link>
                        {certUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPreviewFile({ title: ach.title, url: certUrl })
                            }
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {t("common.preview")}
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
                <p className="font-mono text-xs text-[#71717A]">
                  {t("common.pageOf", {
                    page: achievementPagination.page,
                    totalPages: achievementPagination.totalPages,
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
                    disabled={page >= achievementPagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t("common.next")}
                  </Button>
                </div>
              </div>
            </>
          )
        ) : (
          /* Ranking Tab */
          <div className="rounded-lg border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 px-5 py-4">
              <h2 className="text-sm font-semibold tracking-tight text-[#09090B]">
                {t("home.rankingTitle")}
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                {t("home.rankingSubtitle")}
              </p>
            </div>

            {ranking.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#71717A]">
                {t("home.emptyRanking")}
              </p>
            ) : (
              <div className="divide-y divide-zinc-200">
                {ranking.map((item) => {
                  const avatarUrl = getFileUrl(item.avatarPath);
                  return (
                    <div
                      key={item.studentProfileId}
                      className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className={cn(
                            "w-7 font-mono text-sm font-semibold",
                            item.rank === 1
                              ? "text-[#09090B]"
                              : "text-[#71717A]"
                          )}
                        >
                          #{String(item.rank).padStart(2, "0")}
                        </span>

                        {avatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={avatarUrl}
                            alt={item.name}
                            className="h-9 w-9 rounded-full border border-zinc-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-[#FAFAFA] font-mono text-xs font-semibold text-[#09090B]">
                            {item.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}

                        <div>
                          <p className="text-sm font-medium text-[#09090B]">
                            {item.name}
                          </p>
                          <p className="font-mono text-xs text-[#71717A]">
                            {item.nim} · {item.studyProgram.code} —{" "}
                            <span className="font-sans">
                              {locale === "en"
                                ? item.studyProgram.nameEn
                                : item.studyProgram.nameId}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <Badge variant="verified">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          <span className="font-mono">{item.verifiedCount}</span>
                        </Badge>
                        {item.internationalCount > 0 && (
                          <Badge variant="outline">
                            <span className="font-mono">
                              {item.internationalCount}
                            </span>{" "}
                            {t("home.intlShort")}
                          </Badge>
                        )}
                        {item.nationalCount > 0 && (
                          <Badge variant="outline">
                            <span className="font-mono">
                              {item.nationalCount}
                            </span>{" "}
                            {t("home.natlShort")}
                          </Badge>
                        )}
                        <Link href={`/portfolio/${item.nim}`}>
                          <Button variant="outline" size="sm">
                            {t("home.viewPortfolio")}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <FilePreviewModal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.title ?? ""}
        fileUrl={previewFile?.url ?? null}
      />
    </main>
  );
}

export default function HomePage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-10 text-center text-xs text-[#71717A]">...</div>
      }
    >
      <HomePageContent />
    </React.Suspense>
  );
}
