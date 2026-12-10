import * as React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { StudentDashboardClient } from "@/components/dashboard/student-dashboard";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (user?.role === "ADMIN") {
    redirect("/admin");
  }

  return (
    <React.Suspense
      fallback={
        <div className="p-10 text-center text-xs text-[#71717A]">...</div>
      }
    >
      <StudentDashboardClient />
    </React.Suspense>
  );
}
