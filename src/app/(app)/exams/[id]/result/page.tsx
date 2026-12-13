import React, { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getExamWithDetails } from "@/lib/data";
import { ExamResultView } from "@/components/exams/exam-result-view";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Examination Result",
};

async function ExamResultContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const details = await getExamWithDetails(id);

  if (!details) {
    notFound();
  }

  if (details.exam.status === "in_progress") {
    redirect(`/exams/${id}`);
  }

  return <ExamResultView exam={details.exam} questions={details.questions} />;
}

export default function ExamResultPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={3} />}>
      <ExamResultContent params={props.params} />
    </Suspense>
  );
}
