import React, { Suspense } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getSubjectsWithStats,
  getTopicsBySubject,
  getTopicQuestionCountsBySubject,
} from "@/lib/data";
import { ExamConfigForm } from "@/components/exams/exam-config-form";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Take Examination",
};

async function NewExamContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const defaultSubjectId = typeof sp.subjectId === "string" ? sp.subjectId : undefined;
  const defaultTopic = typeof sp.topic === "string" ? sp.topic : undefined;

  const [{ profile }, subjects, topicsBySubject, topicCountsBySubject] = await Promise.all([
    requireUser(),
    getSubjectsWithStats(),
    getTopicsBySubject(),
    getTopicQuestionCountsBySubject(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Take Examination
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Select a subject and topics. Set the number of questions and duration, then start your
          examination.
        </p>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No subjects available"
          description="Create a subject and add questions before taking an examination."
          action={
            <Link href="/subjects">
              <Button>Manage Subjects</Button>
            </Link>
          }
        />
      ) : (
        <ExamConfigForm
          subjects={subjects}
          topicsBySubject={topicsBySubject}
          topicCountsBySubject={topicCountsBySubject}
          defaultSubjectId={defaultSubjectId}
          defaultTopic={defaultTopic}
          defaultDurationMinutes={profile?.default_exam_duration ?? 20}
        />
      )}
    </div>
  );
}

export default function NewExamPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={2} />}>
      <NewExamContent searchParams={props.searchParams} />
    </Suspense>
  );
}
