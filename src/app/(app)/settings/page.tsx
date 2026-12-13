import React, { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { SettingsForm } from "@/components/settings/settings-form";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Settings",
};

async function SettingsContent() {
  const { user, profile } = await requireUser();

  const resolvedProfile = profile ?? {
    id: user.id,
    email: user.email,
    full_name: user.email.split("@")[0],
    preferred_language: "en" as const,
    default_exam_duration: 20,
    subjects_seeded: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, default exam duration, theme, default subjects, and full data backup.
        </p>
      </div>

      <SettingsForm profile={resolvedProfile} canManage={user.role === "admin"} />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={2} />}>
      <SettingsContent />
    </Suspense>
  );
}
