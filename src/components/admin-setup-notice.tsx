export function AdminSetupNotice({ error }: { error: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <section className="w-full max-w-xl rounded-2xl border border-amber-200 bg-white p-7 shadow-sm dark:border-amber-900 dark:bg-slate-900">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Administrator setup required
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          Add your own <code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code> values to
          <code> .env.local</code>, then restart the development server. Keep the password private;
          do not share it in chat or commit it to the repository.
        </p>
      </section>
    </main>
  );
}
