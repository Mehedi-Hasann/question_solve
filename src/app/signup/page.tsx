import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminSetupNotice } from "@/components/admin-setup-notice";
import { AuthForm } from "@/components/auth-form";
import { getAuthenticatedContext } from "@/lib/auth";

async function SignupPageContent() {
  await connection();
  const context = await getAuthenticatedContext();
  if (context.user) redirect("/dashboard");
  if (context.setupError) return <AdminSetupNotice error={context.setupError} />;
  if (!context.configured) {
    return (
      <main className="mx-auto max-w-xl p-8 text-slate-700 dark:text-slate-200">
        Database is not configured. Set DATABASE_URL and run the database migrations.
      </main>
    );
  }
  return <AuthForm mode="signup" />;
}

export default function SignupPage() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading sign up...</main>}>
      <SignupPageContent />
    </Suspense>
  );
}
