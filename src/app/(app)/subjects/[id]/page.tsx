import React, { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  PlusCircle,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getTopicQuestionCount,
  getTopicQuestions,
  getSubjectById,
  getTopicsBySubject,
} from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";
import { SubjectIcon } from "@/components/subject-icon";
import { TopicDeleteButton } from "@/components/subjects/topic-delete-button";
import { TopicExamDetails } from "@/components/subjects/topic-exam-details";
import { TopicLink } from "@/components/subjects/topic-link";

export const metadata = {
  title: "Subject Questions",
};

async function SubjectDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const [{ user, profile }, subject, topicsBySubject] = await Promise.all([
    requireUser(),
    getSubjectById(id),
    getTopicsBySubject(),
  ]);

  if (!subject) {
    notFound();
  }

  const topics = topicsBySubject[subject.id] ?? [];
  const canManage = user.role === "admin";
  const selectedTopic = typeof sp.topic === "string" ? sp.topic : undefined;
  if (selectedTopic) {
    if (!topics.includes(selectedTopic)) {
      notFound();
    }

    const showAnswers = sp.answers === "1";
    const questions = showAnswers
      ? await getTopicQuestions(subject.id, selectedTopic)
      : [];
    const questionCount = showAnswers
      ? questions.length
      : await getTopicQuestionCount(subject.id, selectedTopic);

    if (questionCount === 0) {
      notFound();
    }

    return (
      <TopicExamDetails
        subjectId={subject.id}
        subjectName={subject.name}
        topic={selectedTopic}
        questionCount={questionCount}
        durationMinutes={profile?.default_exam_duration ?? 20}
        showAnswers={showAnswers}
        questions={questions}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/subjects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Subjects
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">{subject.mcq_count} MCQ</Badge>
            <Badge variant="outline">{subject.written_count} Written</Badge>
            <Badge variant="success">{subject.easy_count} Easy</Badge>
            <Badge variant="warning">{subject.medium_count} Medium</Badge>
            <Badge variant="danger">{subject.hard_count} Hard</Badge>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: subject.color }}
            >
              <SubjectIcon name={subject.icon} className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                {subject.name}
              </h1>
              {subject.description ? (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {subject.description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage ? (
              <Link href={`/questions/new?subjectId=${subject.id}`}>
                <Button variant="outline">
                  <PlusCircle className="h-4 w-4" />
                  Add Question
                </Button>
              </Link>
            ) : null}
            {subject.question_count > 0 ? (
              <Link href={`/exams/new?subjectId=${subject.id}`}>
                <Button>
                  <ClipboardCheck className="h-4 w-4" />
                  Take Exam
                </Button>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <section
        aria-labelledby="subject-topics-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4">
          <h2
            id="subject-topics-heading"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            Topics
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select a topic to view its exam details and practice options.
          </p>
        </div>
        {topics.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {topics.map((subjectTopic) => (
              <div key={subjectTopic} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <TopicLink
                  subjectId={subject.id}
                  topic={subjectTopic}
                />
                {canManage ? (
                  <TopicDeleteButton subjectId={subject.id} topic={subjectTopic} />
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No topics yet. Add a question and assign it to a topic to create one here.
            {canManage ? (
              <>
                <Link
                  href={`/questions/new?subjectId=${subject.id}`}
                  className="ml-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Add a question
                </Link>
                .
              </>
            ) : null}
          </div>
        )}
      </section>

    </div>
  );
}

export default function SubjectDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <SubjectDetailContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
