import React, { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSubjectsWithStats, getTopicsBySubject } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import { AddQuestionTabs } from "@/components/questions/add-question-tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Add New Question",
};

async function NewQuestionContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const defaultSubjectId = typeof sp.subjectId === "string" ? sp.subjectId : undefined;
  const [subjects, topicsBySubject] = await Promise.all([
    getSubjectsWithStats(),
    getTopicsBySubject(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={defaultSubjectId ? `/subjects/${defaultSubjectId}` : "/questions"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {defaultSubjectId ? "Back to Subject" : "Back to Question Bank"}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Add New Question
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Add a question manually or import questions from a CSV/JSON file.
        </p>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<ArrowLeft className="h-6 w-6" />}
          title="No subjects available"
          description="Create at least one subject before adding questions."
          action={
            <Link href="/subjects">
              <Button>Go to Subjects</Button>
            </Link>
          }
        />
      ) : (
        <AddQuestionTabs
          subjects={subjects}
          topicsBySubject={topicsBySubject}
          defaultSubjectId={defaultSubjectId}
        />
      )}
    </div>
  );
}

export default function NewQuestionPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={2} />}>
      <NewQuestionContent searchParams={props.searchParams} />
    </Suspense>
  );
}
