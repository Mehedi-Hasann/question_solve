import React, { Suspense } from "react";
import { getQuestionsPaginated, getSubjectsWithStats } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { QuestionBankExplorer } from "@/components/questions/question-bank-explorer";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";
import type { DifficultyLevel, QuestionType } from "@/types/database";

export const metadata = {
  title: "Question Bank",
};

async function QuestionBankContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const subjectId = typeof sp.subjectId === "string" ? sp.subjectId : "all";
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

  const [subjects, paginated, { user }] = await Promise.all([
    getSubjectsWithStats(),
    getQuestionsPaginated({
      subjectId,
      search,
      difficulty,
      questionType,
      sort,
      page,
      pageSize: 15,
    }),
    requireUser(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Question Bank
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Browse, search, filter, export, and manage all permanently stored questions across your
          subjects.
        </p>
      </div>

      <QuestionBankExplorer
        questions={paginated.questions}
        subjects={subjects}
        canManage={user.role === "admin"}
        totalCount={paginated.totalCount}
        page={paginated.page}
        totalPages={paginated.totalPages}
        initialFilters={{
          subjectId,
          topic: "all",
          search,
          difficulty,
          questionType,
          sort,
        }}
      />
    </div>
  );
}

export default function QuestionBankPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <QuestionBankContent searchParams={props.searchParams} />
    </Suspense>
  );
}
