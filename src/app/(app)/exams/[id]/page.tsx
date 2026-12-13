import React, { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getExamWithDetails } from "@/lib/data";
import { ExamRunner } from "@/components/exams/exam-runner";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "Active Examination",
};

async function ExamSessionContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const details = await getExamWithDetails(id);

  if (!details) {
    notFound();
  }

  if (details.exam.status === "completed") {
    redirect(`/exams/${id}/result`);
  }

  return <ExamRunner exam={details.exam} questions={details.questions} />;
}

export default function ExamSessionPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton cards={2} />}>
      <ExamSessionContent params={props.params} />
    </Suspense>
  );
}
