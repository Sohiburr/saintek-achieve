"use client";

import { useLanguage } from "@/components/providers/language-provider";

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="no-print mt-auto border-t border-zinc-200 bg-white py-5">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-[#71717A] sm:flex-row sm:px-6">
        <p>{t("brand.footer")}</p>
        <p className="font-medium text-[#09090B]">{t("brand.faculty")}</p>
      </div>
    </footer>
  );
}
