import React, { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, PlusCircle, Shuffle } from "lucide-react";
import { getQuestionsPaginated, getSubjectById, getSubjectsWithStats } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";
import { SubjectIcon } from "@/components/subject-icon";
import { QuestionBankExplorer } from "@/components/questions/question-bank-explorer";
import type { DifficultyLevel, QuestionType } from "@/types/database";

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

  const [subject, allSubjects] = await Promise.all([
    getSubjectById(id),
    getSubjectsWithStats(),
  ]);

  if (!subject) {
    notFound();
  }

  const search = typeof sp.search === "string" ? sp.search : "";
  const difficulty =
    typeof sp.difficulty === "string" && ["easy", "medium", "hard"].includes(sp.difficulty)
      ? (sp.difficulty as DifficultyLevel)
      : "all";
  const questionType =
    typeof sp.questionType === "string" && ["mcq", "written"].includes(sp.questionType)
      ? (sp.questionType as QuestionType)
      : "all";
  const sort =
    typeof sp.sort === "string" &&
    ["newest", "oldest", "difficulty_asc", "difficulty_desc"].includes(sp.sort)
      ? (sp.sort as "newest" | "oldest" | "difficulty_asc" | "difficulty_desc")
      : "newest";
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const paginated = await getQuestionsPaginated({
    subjectId: subject.id,
    search,
    difficulty,
    questionType,
    sort,
    page,
    pageSize: 15,
  });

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
            <Link href={`/questions/new?subjectId=${subject.id}`}>
              <Button variant="outline">
                <PlusCircle className="h-4 w-4" />
                Add Question
              </Button>
            </Link>
            {subject.question_count > 0 ? (
              <>
                <Link href={`/practice?subjectId=${subject.id}`}>
                  <Button variant="secondary">
                    <Shuffle className="h-4 w-4" />
                    Practice
                  </Button>
                </Link>
                <Link href={`/exams/new?subjectId=${subject.id}`}>
                  <Button>
                    <ClipboardCheck className="h-4 w-4" />
                    Take Exam
                  </Button>
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <QuestionBankExplorer
        questions={paginated.questions}
        subjects={allSubjects}
        totalCount={paginated.totalCount}
        page={paginated.page}
        totalPages={paginated.totalPages}
        fixedSubjectId={subject.id}
        initialFilters={{
          subjectId: subject.id,
          search,
          difficulty,
          questionType,
          sort,
        }}
      />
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
