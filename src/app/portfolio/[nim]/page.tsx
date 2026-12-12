"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Bookmark,
  Download,
  FileText,
  Image as ImageIcon,
  Mail,
  Printer,
  QrCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { FilePreviewModal } from "@/components/ui/file-preview-modal";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { getFileUrl } from "@/lib/i18n";
import {
  localizeFaculty,
  localizeOrganizationRole,
} from "@/lib/i18n-helpers";
import { cn } from "@/lib/utils";

interface PortfolioDetail {
  id: string;
  nim: string;
  faculty: string;
  bio: string | null;
  avatarPath: string | null;
  portfolioSlug: string;
  applauseCount: number;
  isBookmarked: boolean;
  user: { id: string; name: string; email: string };
  studyProgram: { id: string; code: string; nameId: string; nameEn: string };
  achievements: Array<{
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
  }>;
  organizations: Array<{
    id: string;
    name: string;
    role: string;
    period: string;
    description: string | null;
    certificatePath: string | null;
    certificateName: string | null;
  }>;
  trainings: Array<{
    id: string;
    title: string;
    organizer: string;
    eventDate: string;
    certificatePath: string | null;
    certificateName: string | null;
  }>;
  otherActivities: Array<{
    id: string;
    title: string;
    role: string;
    organizer: string;
    eventDate: string;
    description: string | null;
    certificatePath: string | null;
    certificateName: string | null;
  }>;
}

function ClapIcon({
  className,
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M11 4.5 13 2l1.5 2.5" />
      <path d="M5 9.5 3.5 7.5" />
      <path d="M19 9.5 20.5 7.5" />
      <path d="M7.8 14.2 5.2 11.6a1.5 1.5 0 0 1 2.1-2.1l2.4 2.4" />
      <path d="M9.7 11.9 7.6 9.8a1.5 1.5 0 0 1 2.1-2.1l3.1 3.1" />
      <path d="m12.8 10.8-1.5-1.5a1.5 1.5 0 0 1 2.1-2.1l4.3 4.3a5.5 5.5 0 0 1-7.8 7.8l-3.9-3.9a1.5 1.5 0 0 1 2.1-2.1l1.2 1.2" />
    </svg>
  );
}

export default function PortfolioDetailPage() {
  const params = useParams<{ nim: string }>();
  const { locale, t } = useLanguage();
  const { user } = useAuth();
  const toast = useToast();

  const [portfolio, setPortfolio] = React.useState<PortfolioDetail | null>(null);
  const [errorState, setErrorState] = React.useState<
    "not_found" | "server_error" | null
  >(null);
  const [loading, setLoading] = React.useState(true);
  const [qrOpen, setQrOpen] = React.useState(false);
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [portfolioUrl, setPortfolioUrl] = React.useState<string>("");
  const [previewFile, setPreviewFile] = React.useState<{
    title: string;
    url: string;
  } | null>(null);
  const [applaused, setApplaused] = React.useState(false);
  const [applausePop, setApplausePop] = React.useState(false);
  const [applauseBusy, setApplauseBusy] = React.useState(false);

  React.useEffect(() => {
    if (!portfolio?.nim) return;
    try {
      const stored = window.localStorage.getItem(`applaused_${portfolio.nim}`);
      setApplaused(stored === "true");
    } catch {
      setApplaused(false);
    }
  }, [portfolio?.nim]);

  React.useEffect(() => {
    if (!params?.nim) return;
    setLoading(true);
    setErrorState(null);
    fetch(`/api/portfolios/${encodeURIComponent(params.nim)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (res.status === 404) {
          setErrorState("not_found");
          return null;
        }
        if (!res.ok) {
          setErrorState("server_error");
          return null;
        }
        const json = await res.json();
        return json.data as PortfolioDetail;
      })
      .then((data) => setPortfolio(data))
      .catch(() => {
        setErrorState("server_error");
        setPortfolio(null);
      })
      .finally(() => setLoading(false));
  }, [params?.nim]);

  const handleOpenQr = async () => {
    const url = window.location.href;
    setPortfolioUrl(url);
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 280,
        margin: 2,
        color: { dark: "#09090B", light: "#FFFFFF" },
      });
      setQrDataUrl(dataUrl);
      setQrOpen(true);
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl || !portfolio) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `qr-portfolio-${portfolio.nim}.png`;
    link.click();
  };

  const handleToggleBookmark = async () => {
    if (!portfolio) return;
    if (!user) {
      toast.info(t("portfolio.bookmarkLoginRequired"));
      return;
    }
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentProfileId: portfolio.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }
      setPortfolio((prev) =>
        prev ? { ...prev, isBookmarked: Boolean(json.bookmarked) } : prev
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

  const handleApplause = async () => {
    if (!portfolio || applauseBusy) return;
    if (user && user.id === portfolio.user.id) {
      toast.info(t("portfolio.applauseSelfBlocked"));
      return;
    }

    const action: "add" | "remove" = applaused ? "remove" : "add";
    const prevApplaused = applaused;
    const prevCount = portfolio.applauseCount ?? 0;
    const nextApplaused = action === "add";
    const optimisticCount = nextApplaused
      ? prevCount + 1
      : Math.max(0, prevCount - 1);

    setApplauseBusy(true);
    setApplaused(nextApplaused);
    setPortfolio((prev) =>
      prev ? { ...prev, applauseCount: optimisticCount } : prev
    );

    if (nextApplaused) {
      setApplausePop(true);
      window.setTimeout(() => setApplausePop(false), 220);
    }

    try {
      window.localStorage.setItem(
        `applaused_${portfolio.nim}`,
        String(nextApplaused)
      );
    } catch {
      // ignore storage quota errors
    }

    try {
      const res = await fetch(
        `/api/portfolios/${encodeURIComponent(portfolio.nim)}/applause`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        // Rollback optimistic update
        setApplaused(prevApplaused);
        setPortfolio((prev) =>
          prev ? { ...prev, applauseCount: prevCount } : prev
        );
        try {
          window.localStorage.setItem(
            `applaused_${portfolio.nim}`,
            String(prevApplaused)
          );
        } catch {
          // ignore
        }
        toast.error(json.error || t("common.errorGeneric"));
        return;
      }

      if (typeof json.applauseCount === "number") {
        setPortfolio((prev) =>
          prev ? { ...prev, applauseCount: json.applauseCount } : prev
        );
      }
      if (typeof json.applaused === "boolean") {
        setApplaused(json.applaused);
        try {
          window.localStorage.setItem(
            `applaused_${portfolio.nim}`,
            String(json.applaused)
          );
        } catch {
          // ignore
        }
      }
    } catch {
      setApplaused(prevApplaused);
      setPortfolio((prev) =>
        prev ? { ...prev, applauseCount: prevCount } : prev
      );
      try {
        window.localStorage.setItem(
          `applaused_${portfolio.nim}`,
          String(prevApplaused)
        );
      } catch {
        // ignore
      }
      toast.error(t("common.errorGeneric"));
    } finally {
      setApplauseBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-14 text-center text-sm text-[#71717A]">
        {t("common.loading")}
      </main>
    );
  }

  if (!portfolio) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm font-medium text-[#09090B]">
          {errorState === "server_error"
            ? t("common.errorGeneric")
            : t("portfolio.notFound")}
        </p>
        <Link href="/" className="mt-4 inline-block">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("portfolio.backToDirectory")}
          </Button>
        </Link>
      </main>
    );
  }

  const avatarUrl = getFileUrl(portfolio.avatarPath);
  const photoGallery = portfolio.achievements.filter((a) => Boolean(a.photoPath));
  const formattedToday = new Date().toLocaleDateString(
    locale === "en" ? "en-US" : "id-ID",
    { day: "numeric", month: "long", year: "numeric" }
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Back Link (no-print) */}
      <div className="no-print mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] transition-colors hover:text-[#09090B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("portfolio.backToDirectory")}
        </Link>
      </div>

      {/* Print-only Formal Header */}
      <div className="print-only mb-5 border-b border-zinc-900 pb-2">
        <p className="text-xs font-semibold tracking-wider text-[#09090B]">
          {t("portfolio.printHeader")}
        </p>
        <p className="mt-0.5 text-[10px] text-[#71717A]">
          {t("portfolio.printedAt", { date: formattedToday })}
        </p>
      </div>

      {/* Read.cv Style 2-Column Editorial Layout */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left Sticky Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 lg:self-start">
          <div className="space-y-5">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={portfolio.user.name}
                className="h-24 w-24 rounded-2xl border border-zinc-200 object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-zinc-200 bg-[#FAFAFA] font-mono text-xl font-semibold text-[#09090B]">
                {portfolio.user.name.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#09090B]">
                {portfolio.user.name}
              </h1>
              <p className="mt-1 font-mono text-xs text-[#71717A]">
                {portfolio.nim} · {portfolio.studyProgram.code}
              </p>
              <p className="mt-1 text-sm text-[#09090B]">
                {locale === "en"
                  ? portfolio.studyProgram.nameEn
                  : portfolio.studyProgram.nameId}
              </p>
              <p className="text-xs text-[#71717A]">
                {localizeFaculty(portfolio.faculty, locale)}
              </p>
            </div>

            {portfolio.bio && (
              <p className="text-sm leading-relaxed text-[#71717A]">
                {portfolio.bio}
              </p>
            )}

            <div className="space-y-1.5 border-t border-zinc-200 pt-4 text-xs text-[#71717A]">
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{portfolio.user.email}</span>
              </p>
            </div>

            {/* Verified Counter */}
            <div className="flex items-center gap-2">
              <Badge variant="verified">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {portfolio.achievements.length === 1
                  ? t("home.verifiedCountSingular", { count: 1 })
                  : t("home.verifiedCount", {
                      count: portfolio.achievements.length,
                    })}
              </Badge>
            </div>

            {/* Action Buttons (no-print) */}
            <div className="no-print print:hidden flex flex-col gap-2 border-t border-zinc-200 pt-4">
              {!(user && user.id === portfolio.user.id) && (
                <button
                  type="button"
                  onClick={handleApplause}
                  disabled={applauseBusy}
                  aria-pressed={applaused}
                  title={
                    applaused
                      ? t("portfolio.applauseRemove")
                      : t("portfolio.applauseAdd")
                  }
                  className={cn(
                    "inline-flex h-9 w-full items-center justify-between rounded-md border px-3.5 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60",
                    applaused
                      ? "border-[#18181B] bg-[#18181B] text-white hover:bg-[#27272A]"
                      : "border-zinc-200 bg-white text-[#09090B] hover:border-zinc-400 hover:bg-[#FAFAFA]"
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <ClapIcon
                      filled={applaused}
                      className={cn(
                        "h-4 w-4 transition-transform duration-200",
                        applausePop && "scale-125"
                      )}
                    />
                    <span>
                      {applaused
                        ? t("portfolio.applauseRemove")
                        : t("portfolio.applauseAdd")}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-mono text-xs transition-transform duration-200",
                      applaused
                        ? "border-zinc-700 bg-zinc-800 text-white"
                        : "border-zinc-200 bg-[#FAFAFA] text-[#09090B]",
                      applausePop && "scale-110"
                    )}
                  >
                    {portfolio.applauseCount ?? 0}
                  </span>
                </button>
              )}
              <Button
                className="w-full justify-start"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" />
                {t("portfolio.printButton")}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" onClick={handleOpenQr}>
                  <QrCode className="h-3.5 w-3.5" />
                  {t("portfolio.qrButton")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleToggleBookmark}
                >
                  <Bookmark
                    className={cn(
                      "h-3.5 w-3.5",
                      portfolio.isBookmarked && "fill-current"
                    )}
                  />
                  {portfolio.isBookmarked
                    ? t("portfolio.bookmarkedButton")
                    : t("portfolio.bookmarkButton")}
                </Button>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Column: Chronological Timeline */}
        <div className="space-y-10 lg:col-span-8">
          {/* Verified Achievements Timeline */}
          <section>
            <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                {t("portfolio.verifiedAchievements")}
              </h2>
              <span className="font-mono text-xs text-[#71717A]">
                {portfolio.achievements.length}
              </span>
            </div>

            {portfolio.achievements.length === 0 ? (
              <p className="py-4 text-sm text-[#71717A]">
                {t("portfolio.noAchievements")}
              </p>
            ) : (
              <ol className="relative space-y-6 border-l border-zinc-200 pl-6">
                {portfolio.achievements.map((ach) => {
                  const certUrl = getFileUrl(ach.certificatePath);
                  const photoUrl = getFileUrl(ach.photoPath);
                  return (
                    <li key={ach.id} className="print-break-avoid relative">
                      <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full border border-white bg-emerald-500 ring-2 ring-zinc-200" />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#71717A]">
                          {ach.year} ·{" "}
                          {new Date(ach.eventDate).toLocaleDateString(
                            locale === "en" ? "en-US" : "id-ID",
                            { month: "short", day: "numeric" }
                          )}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">
                            {t(`categories.${ach.category}`)}
                          </Badge>
                          <Badge variant="outline">
                            {t(`levels.${ach.level}`)}
                          </Badge>
                          {ach.rank && <Badge>{ach.rank}</Badge>}
                        </div>
                      </div>

                      <h3 className="mt-1.5 text-base font-semibold tracking-tight text-[#09090B]">
                        {ach.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-[#71717A]">
                        {ach.organizer}
                      </p>

                      {ach.description && (
                        <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                          {ach.description}
                        </p>
                      )}

                      {(certUrl || photoUrl) && (
                        <div className="no-print mt-3 flex flex-wrap gap-2">
                          {certUrl && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setPreviewFile({
                                  title: ach.title,
                                  url: certUrl,
                                })
                              }
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {t("portfolio.viewCertificate")}
                            </Button>
                          )}
                          {photoUrl && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setPreviewFile({
                                  title: ach.title,
                                  url: photoUrl,
                                })
                              }
                            >
                              <ImageIcon className="h-3.5 w-3.5" />
                              {t("portfolio.viewPhoto")}
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Organizations Timeline */}
          <section className="print-break-avoid">
            <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                {t("portfolio.organizations")}
              </h2>
              <span className="font-mono text-xs text-[#71717A]">
                {portfolio.organizations.length}
              </span>
            </div>

            {portfolio.organizations.length === 0 ? (
              <p className="py-4 text-sm text-[#71717A]">
                {t("portfolio.noOrganizations")}
              </p>
            ) : (
              <ol className="relative space-y-5 border-l border-zinc-200 pl-6">
                {portfolio.organizations.map((org) => {
                  const certUrl = getFileUrl(org.certificatePath);
                  return (
                    <li
                      key={org.id}
                      className="relative flex flex-col justify-between gap-2 sm:flex-row sm:items-start"
                    >
                      <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full border border-white bg-zinc-400 ring-2 ring-zinc-200" />
                      <div>
                        <p className="font-mono text-xs text-[#71717A]">
                          {org.period}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-[#09090B]">
                          {localizeOrganizationRole(org.role, locale)} —{" "}
                          {org.name}
                        </h3>
                        {org.description && (
                          <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                            {org.description}
                          </p>
                        )}
                      </div>
                      {certUrl && (
                        <Button
                          className="no-print shrink-0"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewFile({ title: org.name, url: certUrl })
                          }
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {t("common.preview")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Trainings Timeline */}
          <section className="print-break-avoid">
            <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                {t("portfolio.trainings")}
              </h2>
              <span className="font-mono text-xs text-[#71717A]">
                {portfolio.trainings.length}
              </span>
            </div>

            {portfolio.trainings.length === 0 ? (
              <p className="py-4 text-sm text-[#71717A]">
                {t("portfolio.noTrainings")}
              </p>
            ) : (
              <ol className="relative space-y-5 border-l border-zinc-200 pl-6">
                {portfolio.trainings.map((trn) => {
                  const certUrl = getFileUrl(trn.certificatePath);
                  return (
                    <li
                      key={trn.id}
                      className="relative flex flex-col justify-between gap-2 sm:flex-row sm:items-start"
                    >
                      <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full border border-white bg-zinc-400 ring-2 ring-zinc-200" />
                      <div>
                        <p className="font-mono text-xs text-[#71717A]">
                          {new Date(trn.eventDate).toLocaleDateString(
                            locale === "en" ? "en-US" : "id-ID",
                            { day: "numeric", month: "short", year: "numeric" }
                          )}
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-[#09090B]">
                          {trn.title}
                        </h3>
                        <p className="text-xs text-[#71717A]">
                          {trn.organizer}
                        </p>
                      </div>
                      {certUrl && (
                        <Button
                          className="no-print shrink-0"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewFile({ title: trn.title, url: certUrl })
                          }
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {t("common.preview")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Other Activities Timeline */}
          <section className="print-break-avoid">
            <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                {t("portfolio.otherActivities")}
              </h2>
              <span className="font-mono text-xs text-[#71717A]">
                {(portfolio.otherActivities ?? []).length}
              </span>
            </div>

            {(portfolio.otherActivities ?? []).length === 0 ? (
              <p className="py-4 text-sm text-[#71717A]">
                {t("portfolio.noOtherActivities")}
              </p>
            ) : (
              <ol className="relative space-y-5 border-l border-zinc-200 pl-6">
                {(portfolio.otherActivities ?? []).map((act) => {
                  const certUrl = getFileUrl(act.certificatePath);
                  return (
                    <li
                      key={act.id}
                      className="relative flex flex-col justify-between gap-2 sm:flex-row sm:items-start"
                    >
                      <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full border border-white bg-zinc-400 ring-2 ring-zinc-200" />
                      <div>
                        <p className="font-mono text-xs text-[#71717A]">
                          {new Date(act.eventDate).toLocaleDateString(
                            locale === "en" ? "en-US" : "id-ID",
                            { day: "numeric", month: "short", year: "numeric" }
                          )}
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-[#09090B]">
                          {act.title}
                        </h3>
                        <p className="text-xs text-[#71717A]">
                          {act.role} · {act.organizer}
                        </p>
                        {act.description && (
                          <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                            {act.description}
                          </p>
                        )}
                      </div>
                      {certUrl && (
                        <Button
                          className="no-print shrink-0"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewFile({ title: act.title, url: certUrl })
                          }
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {t("common.preview")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Activity Photo Gallery (no-print) */}
          {photoGallery.length > 0 && (
            <section className="no-print">
              <div className="mb-4 border-b border-zinc-200 pb-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  {t("portfolio.galleryTitle")}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photoGallery.map((ach) => {
                  const photoUrl = getFileUrl(ach.photoPath);
                  if (!photoUrl) return null;
                  return (
                    <button
                      key={ach.id}
                      type="button"
                      onClick={() =>
                        setPreviewFile({ title: ach.title, url: photoUrl })
                      }
                      className="group overflow-hidden rounded-lg border border-zinc-200 bg-white text-left transition-colors hover:border-zinc-400 cursor-pointer"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt={ach.title}
                        className="h-28 w-full object-cover"
                      />
                      <p className="line-clamp-1 px-2.5 py-2 text-xs text-[#09090B]">
                        {ach.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* QR Code Modal */}
      <Modal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={t("portfolio.qrModalTitle")}
        description={t("portfolio.qrModalDesc")}
      >
        <div className="flex flex-col items-center gap-4">
          {qrDataUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={qrDataUrl}
              alt="QR Code"
              className="h-56 w-56 rounded-lg border border-zinc-200 p-2"
            />
          )}
          <p className="w-full break-all rounded-md border border-zinc-200 bg-[#FAFAFA] px-3 py-2 text-center font-mono text-xs text-[#71717A]">
            {portfolioUrl}
          </p>
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setQrOpen(false)}>
              {t("common.close")}
            </Button>
            <Button size="sm" onClick={handleDownloadQr}>
              <Download className="h-3.5 w-3.5" />
              {t("portfolio.downloadQr")}
            </Button>
          </div>
        </div>
      </Modal>

      <FilePreviewModal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.title ?? ""}
        fileUrl={previewFile?.url ?? null}
      />
    </main>
  );
}
