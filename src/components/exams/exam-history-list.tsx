"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, Eye, Play, History } from "lucide-react";
import { deleteExamAction } from "@/app/actions/exams";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/toast-provider";
import { formatDate, formatReadableDuration } from "@/lib/utils";
import type { Exam } from "@/types/database";

export function ExamHistoryList({ exams }: { exams: Exam[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deletingExam) return;
    setDeleting(true);
    try {
      const res = await deleteExamAction(deletingExam.id);
      if (!res.ok) {
        toast({ title: "Delete failed", description: res.error, type: "error" });
        return;
      }
      toast({ title: "Exam record deleted", type: "success" });
      setDeletingExam(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  if (exams.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-6 w-6" />}
        title="No examinations taken yet"
        description="Start a timed examination on any subject to track your scores, accuracy, and review explanations."
        action={
          <Link href="/exams/new">
            <Button>Take Your First Exam</Button>
          </Link>
        }
      />
    );
  }

  return (
    <>
      <div className="space-y-3.5">
        {exams.map((exam) => {
          const isCompleted = exam.status === "completed";
          return (
            <Card key={exam.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {exam.title}
                    </h3>
                    <Badge variant={isCompleted ? "success" : "warning"}>
                      {isCompleted ? "Completed" : "In Progress"}
                    </Badge>
                    {exam.written_count > 0 ? (
                      <Badge variant="outline">{exam.written_count} Written</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {exam.subject_name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {exam.total_questions} Questions ·{" "}
                    {isCompleted
                      ? `${exam.correct_count} Correct, ${exam.incorrect_count} Wrong, ${exam.unanswered_count} Unanswered · ${formatReadableDuration(exam.time_taken_seconds)}`
                      : `Started ${formatDate(exam.started_at)}`}
                    {isCompleted ? ` · ${formatDate(exam.completed_at)}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isCompleted ? (
                    <div className="mr-2 text-right">
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {Number(exam.percentage).toFixed(1)}%
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {exam.obtained_marks} / {exam.total_marks} marks
                      </p>
                    </div>
                  ) : null}

                  <Link href={isCompleted ? `/exams/${exam.id}/result` : `/exams/${exam.id}`}>
                    <Button variant={isCompleted ? "outline" : "primary"} size="sm">
                      {isCompleted ? (
                        <>
                          <Eye className="h-4 w-4" />
                          Review Result
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          Resume
                        </>
                      )}
                    </Button>
                  </Link>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeletingExam(exam)}
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    aria-label="Delete exam record"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deletingExam)}
        onClose={() => setDeletingExam(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Examination Record"
        description={`Are you sure you want to remove "${deletingExam?.title ?? ""}" from your exam history? Your original questions in the question bank will not be affected.`}
        confirmLabel="Delete Record"
      />
    </>
  );
}
