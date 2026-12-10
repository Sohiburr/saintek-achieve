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
import { Input, Select } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";

interface StudyProgramItem {
  id: string;
  code: string;
  nameId: string;
  nameEn: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [studyPrograms, setStudyPrograms] = React.useState<StudyProgramItem[]>(
    []
  );
  const [name, setName] = React.useState("");
  const [nim, setNim] = React.useState("");
  const [studyProgramId, setStudyProgramId] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/study-programs")
      .then((res) => res.json())
      .then((json) => {
        const list: StudyProgramItem[] = json.data ?? [];
        setStudyPrograms(list);
        if (list.length > 0) {
          setStudyProgramId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          nim,
          studyProgramId,
          email,
          phone: phone || undefined,
          password,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || t("common.errorGeneric"));
        setLoading(false);
        return;
      }

      await refreshUser();
      toast.success(t("auth.registerSuccess"));
      router.push("/dashboard");
      router.refresh();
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
            {t("auth.registerTitle")}
          </CardTitle>
          <CardDescription>{t("auth.registerSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="reg-name"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.name")}
              </label>
              <Input
                id="reg-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-nim"
                  className="text-xs font-medium text-[#09090B]"
                >
                  {t("auth.nim")}
                </label>
                <Input
                  id="reg-nim"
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
                  htmlFor="reg-prodi"
                  className="text-xs font-medium text-[#09090B]"
                >
                  {t("auth.studyProgram")}
                </label>
                <Select
                  id="reg-prodi"
                  required
                  value={studyProgramId}
                  onChange={(e) => setStudyProgramId(e.target.value)}
                  disabled={loading}
                >
                  {studyPrograms.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.code} — {locale === "en" ? sp.nameEn : sp.nameId}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-email"
                  className="text-xs font-medium text-[#09090B]"
                >
                  {t("auth.email")}
                </label>
                <Input
                  id="reg-email"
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
                  htmlFor="reg-phone"
                  className="text-xs font-medium text-[#09090B]"
                >
                  {t("auth.phone")}{" "}
                  <span className="font-normal text-[#71717A]">
                    ({t("common.optional")})
                  </span>
                </label>
                <Input
                  id="reg-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-password"
                className="text-xs font-medium text-[#09090B]"
              >
                {t("auth.password")}
              </label>
              <Input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading ? t("auth.registering") : t("auth.registerButton")}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-[#71717A]">
            {t("auth.hasAccount")}{" "}
            <Link
              href="/login"
              className="font-medium text-[#09090B] underline-offset-4 hover:underline"
            >
              {t("nav.login")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
