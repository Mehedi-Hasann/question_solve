import React, { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Database,
  FileSpreadsheet,
  Shuffle,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { getAuthenticatedContext } from "@/lib/auth";
import { DEFAULT_SUBJECTS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

async function HomeAuthRedirect() {
  const ctx = await getAuthenticatedContext();
  if (ctx.user) {
    redirect("/dashboard");
  }
  return null;
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900/50 dark:to-slate-950">
      <Suspense fallback={null}>
        <HomeAuthRedirect />
      </Suspense>

      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-md dark:border-slate-800/70 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              My Question Bank
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="info" className="mb-4 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5" />
            Permanent Personal Question Bank &amp; Exam Engine
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Store thousands of questions.{" "}
            <span className="text-blue-600 dark:text-blue-400">Practice &amp; test anytime.</span>
          </h1>
          <p className="mt-4 text-base text-slate-600 sm:text-lg dark:text-slate-300 leading-relaxed">
            Built for BCS, competitive exams, and personal mastery. Full support for Unicode Bengali,
            English, mathematical expressions (LaTeX), timed MCQ &amp; Written exams, instant practice,
            and permanent PostgreSQL storage.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login">
              <Button size="lg" className="px-6">
                Open My Question Bank
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="lg" variant="outline" className="px-6">
                Create Private Account
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <Database className="h-5 w-5 text-blue-600 dark:text-blue-400" />,
              title: "Permanent PostgreSQL DB",
              desc: "Neon Lakebase PostgreSQL keeps your questions safe across devices.",
            },
            {
              icon: <ClipboardList className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
              title: "Timed Exam Simulator",
              desc: "Configurable count, duration, difficulty, auto-submit timer & detailed review.",
            },
            {
              icon: <Shuffle className="h-5 w-5 text-violet-600 dark:text-violet-400" />,
              title: "Random Practice Mode",
              desc: "Instant answer feedback, explanations, and mathematical equation rendering.",
            },
            {
              icon: <FileSpreadsheet className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
              title: "Bulk, CSV & JSON",
              desc: "Bulk entry, duplicate detection warning, CSV/JSON import, export & backup.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                {item.icon}
              </div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <section className="mt-14 rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                10 Pre-configured Core Subjects
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Automatically ready when you sign in, plus unlimited custom subjects.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-2">
            {DEFAULT_SUBJECTS.map((sub, idx) => (
              <div
                key={sub.slug}
                className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: sub.color }}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {sub.name}
                  </p>
                </div>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
