import React, { Suspense } from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { getExamsHistory } from "@/lib/data";
import { ExamHistoryList } from "@/components/exams/exam-history-list";
import { Button } from "@/components/ui/button";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Exam History",
};

async function ExamHistoryContent() {
  const exams = await getExamsHistory();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Exam History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review past examination scores, time taken, and full question-by-question answers.
          </p>
        </div>
        <Link href="/exams/new">
          <Button>
            <ClipboardCheck className="h-4 w-4" />
            New Examination
          </Button>
        </Link>
      </div>

      <ExamHistoryList exams={exams} />
    </div>
  );
}

export default function ExamHistoryPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={3} />}>
      <ExamHistoryContent />
    </Suspense>
  );
}
