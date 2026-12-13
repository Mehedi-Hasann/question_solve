import React, { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

async function AuthenticatedLayoutInner({ children }: { children: React.ReactNode }) {
  await connection();
  const { user, profile } = await requireUser();
  const workspaceName = profile?.full_name || "Personal Workspace";

  return (
    <AppShell workspaceName={workspaceName} username={user.username} role={user.role}>
      {children}
    </AppShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="hidden w-64 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-950" />
      <div className="flex-1 p-6 space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthenticatedLayoutInner>{children}</AuthenticatedLayoutInner>
    </Suspense>
  );
}
