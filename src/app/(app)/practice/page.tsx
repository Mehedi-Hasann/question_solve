import React, { Suspense } from "react";
import { getSubjectsWithStats } from "@/lib/data";
import { PracticeRunner } from "@/components/practice/practice-runner";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Random Practice",
};

async function PracticeContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const defaultSubjectId = typeof sp.subjectId === "string" ? sp.subjectId : undefined;
  const subjects = await getSubjectsWithStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Random Practice Mode
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Practice randomly shuffled questions with instant correctness feedback and explanations.
        </p>
      </div>

      <PracticeRunner subjects={subjects} defaultSubjectId={defaultSubjectId} />
    </div>
  );
}

export default function PracticePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={2} />}>
      <PracticeContent searchParams={props.searchParams} />
    </Suspense>
  );
}
