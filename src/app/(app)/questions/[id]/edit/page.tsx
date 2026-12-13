import React, { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getQuestionById, getSubjectsWithStats, getTopicsBySubject } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import { QuestionForm } from "@/components/questions/question-form";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Edit Question",
};

async function EditQuestionContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const [question, subjects, topicsBySubject] = await Promise.all([
    getQuestionById(id),
    getSubjectsWithStats(),
    getTopicsBySubject(),
  ]);

  if (!question) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/subjects/${question.subject_id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {question.subject?.name || "Subject"}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Edit Question
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Update question text, options, answer, or explanation safely.
        </p>
      </div>

      <QuestionForm
        subjects={subjects}
        topicsBySubject={topicsBySubject}
        initialQuestion={question}
      />
    </div>
  );
}

export default function EditQuestionPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={2} />}>
      <EditQuestionContent params={props.params} />
    </Suspense>
  );
}
