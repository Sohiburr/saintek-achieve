"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  IdCard,
  LogOut,
  Menu,
  Search,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t } = useLanguage();
  const { user, unreadNotifications, logout } = useAuth();
  const toast = useToast();

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const searchBoxRef = React.useRef<HTMLDivElement>(null);
  const desktopInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setMobileOpen(false);
    setSearchFocused(false);
  }, [pathname]);

  // Live debounce search sync when user is already on Home (/)
  React.useEffect(() => {
    if (pathname !== "/") return;
    const timer = window.setTimeout(() => {
      const currentUrl = new URL(window.location.href);
      const currentQ = currentUrl.searchParams.get("q") ?? "";
      const trimmed = searchQuery.trim();
      if (trimmed === currentQ) return;
      if (trimmed) {
        currentUrl.searchParams.set("q", trimmed);
      } else {
        currentUrl.searchParams.delete("q");
      }
      router.replace(`${currentUrl.pathname}${currentUrl.search}`, {
        scroll: false,
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery, pathname, router]);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info(t("auth.logoutSuccess"));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchFocused(false);
    setMobileOpen(false);
    if (trimmed) {
      router.push(`/?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/");
    }
  };

  const handleShortcutClick = (target: string) => {
    setSearchFocused(false);
    setMobileOpen(false);
    if (target === "nim") {
      const trimmed = searchQuery.trim();
      if (trimmed && /^[a-zA-Z0-9-]+$/.test(trimmed)) {
        router.push(`/portfolio/${encodeURIComponent(trimmed)}`);
      } else {
        router.push("/?tab=portfolios");
        window.setTimeout(() => desktopInputRef.current?.focus(), 60);
      }
      return;
    }
    router.push(target);
  };

  const isAdmin = user?.role === "ADMIN";
  const isStudent = user?.role === "STUDENT";

  // Logo click destination by auth role
  const logoHref = !user ? "/login" : isAdmin ? "/admin" : "/dashboard";

  const navLinks = [
    { href: "/", label: t("nav.home"), active: pathname === "/" },
    ...(isStudent
      ? [
          {
            href: "/dashboard",
            label: t("nav.dashboard"),
            active: pathname.startsWith("/dashboard"),
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            href: "/admin",
            label: t("nav.admin"),
            active: pathname.startsWith("/admin"),
          },
        ]
      : []),
  ];

  const shortcuts = [
    {
      key: "directory",
      label: t("nav.shortcutDirectory"),
      desc: t("nav.shortcutDirectoryDesc"),
      target: "/?tab=portfolios",
      icon: Users,
    },
    {
      key: "achievements",
      label: t("nav.shortcutAchievements"),
      desc: t("nav.shortcutAchievementsDesc"),
      target: "/?tab=achievements",
      icon: Award,
    },
    {
      key: "ranking",
      label: t("nav.shortcutRanking"),
      desc: t("nav.shortcutRankingDesc"),
      target: "/?tab=ranking",
      icon: Trophy,
    },
    {
      key: "nim",
      label: t("nav.shortcutNim"),
      desc: t("nav.shortcutNimDesc"),
      target: "nim",
      icon: IdCard,
    },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Brand Logo (role-aware link) + Nav Links */}
        <div className="flex items-center gap-5">
          <Link href={logoHref} className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
                  link.active
                    ? "bg-zinc-100 text-[#09090B]"
                    : "text-[#71717A] hover:text-[#09090B]"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Center: Search Bar with Feature Suggestion Dropdown (Desktop) */}
        <div
          ref={searchBoxRef}
          className="relative hidden flex-1 max-w-sm lg:max-w-md md:block"
        >
          <form onSubmit={handleSearchSubmit}>
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
            <input
              ref={desktopInputRef}
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("nav.searchPlaceholder")}
              aria-label={t("nav.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-zinc-200 bg-[#FAFAFA] pr-3 pl-8 text-xs text-[#09090B] placeholder:text-[#71717A] transition-colors focus:border-zinc-900 focus:bg-white focus:outline-none"
            />
          </form>

          {searchFocused && (
            <div className="absolute top-full left-0 z-50 mt-1.5 w-full rounded-lg border border-zinc-200 bg-white p-1.5">
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                {t("nav.quickShortcuts")}
              </p>
              <div className="space-y-0.5">
                {shortcuts.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleShortcutClick(item.target)}
                      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 cursor-pointer"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#09090B]">
                          {item.label}
                        </p>
                        <p className="truncate text-[11px] text-[#71717A]">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Desktop Right Controls */}
        <div className="hidden items-center gap-2 md:flex">
          <div
            className="inline-flex items-center rounded-md border border-zinc-200 bg-[#FAFAFA] p-0.5 font-mono text-[11px] font-medium"
            role="group"
            aria-label={t("nav.languageSwitcher")}
          >
            <button
              type="button"
              onClick={() => setLocale("id")}
              className={cn(
                "rounded px-2 py-0.5 transition-colors cursor-pointer",
                locale === "id"
                  ? "bg-[#18181B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              )}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={cn(
                "rounded px-2 py-0.5 transition-colors cursor-pointer",
                locale === "en"
                  ? "bg-[#18181B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              )}
            >
              EN
            </button>
          </div>

          {user ? (
            <>
              {isStudent && (
                <Link
                  href="/dashboard?tab=notifications"
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-[#71717A] transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-[#09090B]"
                  aria-label={t("nav.notifications")}
                  title={t("nav.notifications")}
                >
                  <Bell className="h-3.5 w-3.5" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[10px] font-semibold text-white">
                      {unreadNotifications > 9 ? "9+" : unreadNotifications}
                    </span>
                  )}
                </Link>
              )}
              <div className="mx-0.5 h-4 w-px bg-zinc-200" />
              <div className="hidden flex-col text-right lg:flex">
                <span className="max-w-[130px] truncate text-xs font-medium text-[#09090B]">
                  {user.name}
                </span>
                <span className="text-[11px] text-[#71717A]">
                  {t(`roles.${user.role}`)}
                </span>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                {t("nav.logout")}
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/register">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-zinc-300 font-semibold"
                >
                  {t("nav.register")}
                </Button>
              </Link>
              <Link href="/login">
                <Button size="sm" className="font-semibold">
                  {t("nav.login")}
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Right Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <div className="inline-flex items-center rounded-md border border-zinc-200 bg-[#FAFAFA] p-0.5 font-mono text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setLocale("id")}
              className={cn(
                "rounded px-1.5 py-0.5 cursor-pointer",
                locale === "id" ? "bg-[#18181B] text-white" : "text-[#71717A]"
              )}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={cn(
                "rounded px-1.5 py-0.5 cursor-pointer",
                locale === "en" ? "bg-[#18181B] text-white" : "text-[#71717A]"
              )}
            >
              EN
            </button>
          </div>

          {isStudent && (
            <Link
              href="/dashboard?tab=notifications"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-[#71717A]"
              aria-label={t("nav.notifications")}
            >
              <Bell className="h-3.5 w-3.5" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[10px] font-semibold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-[#09090B] cursor-pointer"
            aria-label={mobileOpen ? t("nav.close") : t("nav.menu")}
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-3 md:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("nav.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-zinc-200 bg-[#FAFAFA] pr-3 pl-8 text-xs text-[#09090B] placeholder:text-[#71717A] focus:border-zinc-900 focus:bg-white focus:outline-none"
            />
          </form>

          <div className="mb-3 grid grid-cols-2 gap-1.5">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleShortcutClick(item.target)}
                  className="flex items-center gap-1.5 rounded-md border border-zinc-200 bg-[#FAFAFA] px-2.5 py-2 text-left text-xs font-medium text-[#09090B] cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium",
                  link.active
                    ? "bg-zinc-100 text-[#09090B]"
                    : "text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
                )}
              >
                {link.label}
              </Link>
            ))}

            <div className="my-2 border-t border-zinc-200" />

            {user ? (
              <div className="flex items-center justify-between px-2 py-1">
                <div>
                  <p className="text-sm font-medium text-[#09090B]">
                    {user.name}
                  </p>
                  <p className="text-xs text-[#71717A]">
                    {user.email} · {t(`roles.${user.role}`)}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" />
                  {t("nav.logout")}
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link href="/register">
                  <Button
                    variant="outline"
                    className="w-full border-zinc-300 font-semibold"
                    size="sm"
                  >
                    {t("nav.register")}
                  </Button>
                </Link>
                <Link href="/login">
                  <Button className="w-full font-semibold" size="sm">
                    {t("nav.login")}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
