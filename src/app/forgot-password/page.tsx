"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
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
import { useToast } from "@/components/providers/toast-provider";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const toast = useToast();

  const [email, setEmail] = React.useState("");
  const [nim, setNim] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (newPassword !== confirmPassword) {
      toast.error(t("auth.passwordMismatch"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          nim,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setLoading(false);
        return;
      }

      toast.success(t("auth.resetPasswordSuccess"));
      router.push("/login");
    } catch {
      toast.error(t("common.errorGeneric"));
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:py-16">
      <div className="mb-6 flex justify-center">
        <BrandLogo subtitle={t("brand.subtitle")} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg tracking-tight">
            {t("auth.forgotTitle")}
          </CardTitle>
          <CardDescription>{t("auth.forgotSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="forgot-email"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.campusEmail")}
              </label>
              <Input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="forgot-nim"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.studentNim")}
              </label>
              <Input
                id="forgot-nim"
                required
                minLength={5}
                className="font-mono"
                value={nim}
                onChange={(e) => setNim(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="forgot-new-password"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.newPassword")}
              </label>
              <Input
                id="forgot-new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="forgot-confirm-password"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.confirmNewPassword")}
              </label>
              <Input
                id="forgot-confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading
                ? t("auth.resettingPassword")
                : t("auth.resetPasswordButton")}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-[#71717A]">
            <Link
              href="/login"
              className="font-medium text-[#09090B] underline-offset-4 hover:underline"
            >
              {t("auth.backToLogin")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
