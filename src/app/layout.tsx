import type { Metadata } from "next";
import { cookies } from "next/headers";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LanguageProvider } from "@/components/providers/language-provider";
import { ToastProvider } from "@/components/providers/toast-provider";
import {
  AuthProvider,
  type AuthUser,
} from "@/components/providers/auth-provider";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SaintekAchieve — Student Achievement & Portfolio System FST",
  description:
    "Sistem Informasi Prestasi dan Portofolio Mahasiswa Fakultas Sains dan Teknologi",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialLocale = normalizeLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value
  );

  let initialUser: AuthUser | null = null;
  let initialUnreadCount = 0;

  try {
    const user = await getCurrentUser();
    if (user) {
      initialUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentProfile: user.studentProfile
          ? {
              id: user.studentProfile.id,
              nim: user.studentProfile.nim,
              faculty: user.studentProfile.faculty,
              bio: user.studentProfile.bio,
              phone: user.studentProfile.phone,
              avatarPath: user.studentProfile.avatarPath,
              portfolioSlug: user.studentProfile.portfolioSlug,
              studyProgramId: user.studentProfile.studyProgramId,
              studyProgram: user.studentProfile.studyProgram,
            }
          : null,
      };
      initialUnreadCount = await prisma.notification.count({
        where: { userId: user.id, isRead: false },
      });
    }
  } catch {
    // Allow public rendering even if DB/auth check encounters transient error
  }

  return (
    <html
      lang={initialLocale}
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-white font-sans text-[#09090B] antialiased selection:bg-zinc-900 selection:text-white">
        <LanguageProvider initialLocale={initialLocale}>
          <ToastProvider>
            <AuthProvider
              initialUser={initialUser}
              initialUnreadCount={initialUnreadCount}
            >
              <Navbar />
              <div className="flex-1">{children}</div>
              <Footer />
            </AuthProvider>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
