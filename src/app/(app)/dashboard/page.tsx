import React, { Suspense } from "react";
import Link from "next/link";
import {
  BookOpen,
  ClipboardCheck,
  FileQuestion,
  Trophy,
  PlusCircle,
  Shuffle,
  ArrowRight,
  BarChart3,
} from "lucide-react";
import { getDashboardData } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";
import { SubjectsManager } from "@/components/subjects/subjects-manager";
import { formatDate, formatReadableDuration } from "@/lib/utils";

export const metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  const { stats, subjects, recentExams } = await getDashboardData();
  const maxSubjectCount = Math.max(1, ...subjects.map((s) => s.question_count));

  const kpis = [
    {
      label: "Total Subjects",
      value: stats.totalSubjects,
      sub: "Organized folders",
      icon: <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />,
      bg: "bg-blue-50 dark:bg-blue-950/60",
    },
    {
      label: "Total Questions",
      value: stats.totalQuestions,
      sub: `${stats.totalMcqQuestions} MCQ · ${stats.totalWrittenQuestions} Written`,
      icon: <FileQuestion className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
      bg: "bg-emerald-50 dark:bg-emerald-950/60",
    },
    {
      label: "Total Exams Taken",
      value: stats.totalExamsTaken,
      sub: "Completed sessions",
      icon: <ClipboardCheck className="h-5 w-5 text-violet-600 dark:text-violet-400" />,
      bg: "bg-violet-50 dark:bg-violet-950/60",
    },
    {
      label: "Average Exam Score",
      value: `${stats.averageExamScore}%`,
      sub: stats.totalExamsTaken > 0 ? "Across completed exams" : "Take your first exam",
      icon: <Trophy className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
      bg: "bg-amber-50 dark:bg-amber-950/60",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Overview of your permanent question bank, subject statistics, and examination performance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/questions/new">
            <Button variant="outline">
              <PlusCircle className="h-4 w-4" />
              Add Question
            </Button>
          </Link>
          <Link href="/practice">
            <Button variant="secondary">
              <Shuffle className="h-4 w-4" />
              Random Practice
            </Button>
          </Link>
          <Link href="/exams/new">
            <Button>
              <ClipboardCheck className="h-4 w-4" />
              Take Examination
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</p>
                </div>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${kpi.bg}`}>
                  {kpi.icon}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Subject-wise Question Statistics
              </CardTitle>
              <CardDescription>Question distribution across your subjects</CardDescription>
            </div>
            <Link href="/questions" className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3.5 pt-2">
            {subjects.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No subjects available.</p>
            ) : (
              subjects.map((sub) => {
                const widthPct =
                  sub.question_count === 0
                    ? 0
                    : Math.max(4, Math.round((sub.question_count / maxSubjectCount) * 100));
                return (
                  <Link
                    key={sub.id}
                    href={`/subjects/${sub.id}`}
                    className="block rounded-xl p-2 -mx-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-3 text-sm mb-1.5">
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {sub.name}
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {sub.question_count} Qs
                        {sub.question_count > 0
                          ? ` (${sub.easy_count}E · ${sub.medium_count}M · ${sub.hard_count}H)`
                          : ""}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${widthPct}%`, backgroundColor: sub.color }}
                      />
                    </div>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle>Recent Examinations</CardTitle>
              <CardDescription>Latest completed test sessions</CardDescription>
            </div>
            <Link
              href="/exams/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              History
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            {recentExams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No completed exams yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add questions to any subject and launch an exam to track your scores here.
                </p>
                <Link href="/exams/new" className="mt-4 inline-block">
                  <Button size="sm">Start First Exam</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentExams.map((exam) => (
                  <Link
                    key={exam.id}
                    href={`/exams/${exam.id}/result`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {exam.subject_name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {exam.total_questions} Qs · {formatReadableDuration(exam.time_taken_seconds)} ·{" "}
                        {formatDate(exam.completed_at)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        Number(exam.percentage) >= 75
                          ? "success"
                          : Number(exam.percentage) >= 40
                            ? "warning"
                            : "danger"
                      }
                    >
                      {Number(exam.percentage).toFixed(0)}%
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <SubjectsManager
        subjects={subjects}
        heading="All Subjects"
        subheading="Click any subject card to view its questions, add new items, or start an examination."
      />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
