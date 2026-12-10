"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setLoading(false);
        return;
      }

      const loggedInUser = await refreshUser();
      toast.success(t("auth.loginSuccess"));

      const callbackUrl = searchParams.get("callbackUrl");
      const safeCallback =
        callbackUrl &&
        callbackUrl.startsWith("/") &&
        !callbackUrl.startsWith("//")
          ? callbackUrl
          : null;

      if (safeCallback) {
        router.push(safeCallback);
      } else if ((loggedInUser?.role ?? json.user?.role) === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch {
      toast.error(t("common.errorGeneric"));
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    await performLogin(email, password);
  };

  const handleDemoClick = async (demoEmail: string, demoPassword: string) => {
    if (loading) return;
    setEmail(demoEmail);
    setPassword(demoPassword);
    await performLogin(demoEmail, demoPassword);
  };

  return (
    <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:py-16">
      <div className="mb-6 flex justify-center">
        <BrandLogo subtitle={t("brand.subtitle")} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg tracking-tight">
            {t("auth.loginTitle")}
          </CardTitle>
          <CardDescription>{t("auth.loginSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.email")}
              </label>
              <Input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="text-xs font-medium text-[#09090B]"
                >
                  {t("auth.password")}
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#71717A] underline-offset-4 hover:text-[#09090B] hover:underline"
                >
                  {t("auth.forgotPasswordLink")}
                </Link>
              </div>
              <Input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading ? t("auth.loggingIn") : t("auth.loginButton")}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-[#71717A]">
            {t("auth.noAccount")}{" "}
            <Link
              href="/register"
              className="font-medium text-[#09090B] underline-offset-4 hover:underline"
            >
              {t("nav.register")}
            </Link>
          </p>
        </CardContent>
      </Card>

      {/* Quick Demo Accounts */}
      <div className="mt-5 rounded-lg border border-zinc-200 bg-[#FAFAFA] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-tight text-[#09090B]">
            {t("auth.demoTitle")}
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-[#71717A]">{t("auth.demoSubtitle")}</p>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDemoClick("admin@fst.ac.id", "AdminFST123!")}
            className="group flex flex-col items-start gap-1 rounded-md border border-zinc-200 bg-white p-3 text-left transition-colors hover:border-zinc-900 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <div className="flex w-full items-center justify-between text-xs font-semibold text-[#09090B]">
              <span>{t("auth.demoAdminTitle")}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#71717A] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]" />
            </div>
            <p className="text-[11px] leading-relaxed text-[#71717A]">
              {t("auth.demoAdminDesc")}
            </p>
            <span className="mt-1 font-mono text-[11px] text-[#09090B]">
              admin@fst.ac.id
            </span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() =>
              handleDemoClick("mahasiswa@fst.ac.id", "UserFST123!")
            }
            className="group flex flex-col items-start gap-1 rounded-md border border-zinc-200 bg-white p-3 text-left transition-colors hover:border-zinc-900 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <div className="flex w-full items-center justify-between text-xs font-semibold text-[#09090B]">
              <span>{t("auth.demoStudentTitle")}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#71717A] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]" />
            </div>
            <p className="text-[11px] leading-relaxed text-[#71717A]">
              {t("auth.demoStudentDesc")}
            </p>
            <span className="mt-1 font-mono text-[11px] text-[#09090B]">
              mahasiswa@fst.ac.id
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-10 text-center text-xs text-[#71717A]">...</div>
      }
    >
      <LoginFormContent />
    </React.Suspense>
  );
}
