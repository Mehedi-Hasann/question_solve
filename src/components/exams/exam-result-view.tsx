"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  Trophy,
  RotateCcw,
  FileEdit,
  ArrowLeft,
} from "lucide-react";
import { reviewWrittenAnswerAction } from "@/app/actions/exams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MathText } from "@/components/math-text";
import { useToast } from "@/components/toast-provider";
import { cn, formatDate, formatReadableDuration } from "@/lib/utils";
import type { AnswerReviewStatus, Exam, ExamQuestionWithAnswer } from "@/types/database";

interface ExamResultViewProps {
  exam: Exam;
  questions: ExamQuestionWithAnswer[];
}

export function ExamResultView({ exam, questions }: ExamResultViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [filter, setFilter] = useState<"all" | "correct" | "incorrect" | "unanswered">("all");
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const writtenQuestions = questions.filter((q) => q.question_type === "written");
  const mcqQuestions = questions.filter((q) => q.question_type === "mcq");

  const filteredMcq = mcqQuestions.filter((q) => {
    const selected = q.answer?.selected_answer;
    if (filter === "correct") return q.answer?.is_correct === true;
    if (filter === "incorrect") return Boolean(selected) && q.answer?.is_correct === false;
    if (filter === "unanswered") return !selected;
    return true;
  });

  const handleManualReview = async (
    examQuestionId: string,
    reviewStatus: Extract<
      AnswerReviewStatus,
      "reviewed_correct" | "reviewed_partial" | "reviewed_incorrect"
    >,
    awardedMarks: number
  ) => {
    setReviewingId(examQuestionId);
    try {
      const res = await reviewWrittenAnswerAction({
        examId: exam.id,
        examQuestionId,
        reviewStatus,
        awardedMarks,
      });
      if (!res.ok) {
        toast({ title: "Review update failed", description: res.error, type: "error" });
        return;
      }
      toast({ title: "Written answer review saved", type: "success" });
      router.refresh();
    } finally {
      setReviewingId(null);
    }
  };

  const statItems = [
    { label: "Total Questions", value: exam.total_questions, tone: "text-slate-900 dark:text-white" },
    { label: "Correct Answers", value: exam.correct_count, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "Incorrect Answers", value: exam.incorrect_count, tone: "text-rose-600 dark:text-rose-400" },
    { label: "Unanswered", value: exam.unanswered_count, tone: "text-amber-600 dark:text-amber-400" },
    { label: "Total Marks", value: exam.total_marks, tone: "text-slate-900 dark:text-white" },
    { label: "Obtained Marks", value: exam.obtained_marks, tone: "text-blue-600 dark:text-blue-400" },
    { label: "Percentage", value: `${Number(exam.percentage).toFixed(1)}%`, tone: "text-violet-600 dark:text-violet-400" },
    { label: "Time Taken", value: formatReadableDuration(exam.time_taken_seconds), tone: "text-slate-900 dark:text-white" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/exams/history"
            className="mb-2 hidden items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 lg:inline-flex"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Exam History
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {exam.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {exam.subject_name} · Completed {formatDate(exam.completed_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {exam.subject_id ? (
            <Link href={`/exams/new?subjectId=${exam.subject_id}`}>
              <Button>
                <RotateCcw className="h-4 w-4" />
                Retake Subject Exam
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Score Banner + 8 Metrics */}
      <Card>
        <CardContent className="space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                <Trophy className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Final Score
                </p>
                <p className="flex flex-wrap items-baseline gap-x-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                  {Number(exam.percentage).toFixed(1)}%
                  <span className="text-base font-medium text-slate-500 dark:text-slate-400">
                    ({exam.obtained_marks} / {exam.total_marks} marks)
                  </span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-4 w-4" />
              Duration limit: {exam.duration_minutes}m · Mode: {exam.selection_mode}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {statItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className={cn("mt-1 text-xl font-bold", item.tone)}>{item.value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Written Questions Separate Manual Review Section */}
      {writtenQuestions.length > 0 ? (
        <Card>
          <CardHeader className="border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="flex items-center gap-2">
              <FileEdit className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              Written Questions — Manual Review ({writtenQuestions.length})
            </CardTitle>
            <CardDescription>
              Written answers are shown separately so you can compare them against your model
              answers and self-grade them.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-5">
            {writtenQuestions.map((q) => {
              const reviewStatus = q.answer?.review_status ?? "pending_review";
              const isPending = reviewStatus === "pending_review";
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 p-5 space-y-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">
                      Question #{q.question_order} · Written ({q.marks} mark)
                    </span>
                    <Badge
                      variant={
                        reviewStatus === "reviewed_correct"
                          ? "success"
                          : reviewStatus === "reviewed_partial"
                            ? "warning"
                            : reviewStatus === "reviewed_incorrect"
                              ? "danger"
                              : "outline"
                      }
                    >
                      {isPending
                        ? "Pending Manual Review"
                        : reviewStatus === "reviewed_correct"
                          ? `Reviewed: Correct (${q.answer?.awarded_marks} mark)`
                          : reviewStatus === "reviewed_partial"
                            ? `Reviewed: Partial (${q.answer?.awarded_marks} mark)`
                            : "Reviewed: Incorrect (0 mark)"}
                    </Badge>
                  </div>

                  <div className="text-base font-medium text-slate-900 dark:text-slate-100">
                    <MathText text={q.question_text} />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl bg-slate-50 p-3.5 text-sm dark:bg-slate-950/60">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Your Written Answer
                      </p>
                      {q.answer?.selected_answer ? (
                        <MathText text={q.answer.selected_answer} />
                      ) : (
                        <span className="italic text-slate-400">No answer submitted</span>
                      )}
                    </div>

                    <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 text-sm dark:border-emerald-900/50 dark:bg-emerald-950/30">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Model / Reference Answer
                      </p>
                      <MathText text={q.correct_answer} />
                    </div>
                  </div>

                  {q.explanation ? (
                    <div className="rounded-xl bg-blue-50/50 p-3.5 text-sm text-slate-700 dark:bg-blue-950/30 dark:text-slate-300">
                      <span className="font-semibold">Explanation: </span>
                      <MathText text={q.explanation} />
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-500 mr-1">Self-grade:</span>
                    <Button
                      size="sm"
                      variant={reviewStatus === "reviewed_correct" ? "primary" : "outline"}
                      disabled={reviewingId === q.id}
                      onClick={() => handleManualReview(q.id, "reviewed_correct", q.marks)}
                    >
                      Correct ({q.marks})
                    </Button>
                    <Button
                      size="sm"
                      variant={reviewStatus === "reviewed_partial" ? "primary" : "outline"}
                      disabled={reviewingId === q.id}
                      onClick={() => handleManualReview(q.id, "reviewed_partial", q.marks * 0.5)}
                    >
                      Partial ({q.marks * 0.5})
                    </Button>
                    <Button
                      size="sm"
                      variant={reviewStatus === "reviewed_incorrect" ? "danger" : "outline"}
                      disabled={reviewingId === q.id}
                      onClick={() => handleManualReview(q.id, "reviewed_incorrect", 0)}
                    >
                      Incorrect (0)
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* MCQ Detailed Answer Review */}
      {mcqQuestions.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800">
            <div>
              <CardTitle>Detailed Answer Review ({mcqQuestions.length} MCQ)</CardTitle>
              <CardDescription>
                Inspect your selected option, the correct answer, and full explanation.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["correct", "Correct"],
                  ["incorrect", "Incorrect"],
                  ["unanswered", "Unanswered"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    filter === key
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="pt-6 space-y-4">
            {filteredMcq.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No questions match this filter.
              </p>
            ) : (
              filteredMcq.map((q) => {
                const selected = q.answer?.selected_answer;
                const isCorrect = q.answer?.is_correct === true;
                const isUnanswered = !selected;

                return (
                  <div
                    key={q.id}
                    className={cn(
                      "rounded-2xl border p-5 space-y-4",
                      isCorrect
                        ? "border-emerald-200/80 dark:border-emerald-900/60"
                        : isUnanswered
                          ? "border-amber-200/80 dark:border-amber-900/60"
                          : "border-rose-200/80 dark:border-rose-900/60"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500">
                        Question #{q.question_order}
                      </span>
                      {isCorrect ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                        </Badge>
                      ) : isUnanswered ? (
                        <Badge variant="warning">
                          <MinusCircle className="h-3.5 w-3.5" /> Unanswered
                        </Badge>
                      ) : (
                        <Badge variant="danger">
                          <XCircle className="h-3.5 w-3.5" /> Incorrect
                        </Badge>
                      )}
                    </div>

                    <div className="text-base font-medium text-slate-900 dark:text-slate-100">
                      <MathText text={q.question_text} />
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {(
                        [
                          ["A", q.option_a],
                          ["B", q.option_b],
                          ["C", q.option_c],
                          ["D", q.option_d],
                        ] as const
                      ).map(([optKey, optText]) => {
                        const isRight = q.correct_answer.toUpperCase() === optKey;
                        const isPicked = selected?.toUpperCase() === optKey;
                        return (
                          <div
                            key={optKey}
                            className={cn(
                              "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm",
                              isRight
                                ? "border-emerald-400 bg-emerald-50/80 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200"
                                : isPicked
                                  ? "border-rose-400 bg-rose-50/80 text-rose-900 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200"
                                  : "border-slate-200/70 bg-slate-50/50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300"
                            )}
                          >
                            <span className="font-bold shrink-0">{optKey}.</span>
                            <span className="flex-1">
                              <MathText text={optText} />
                            </span>
                            {isRight ? (
                              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                Correct
                              </span>
                            ) : isPicked ? (
                              <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                                Your Choice
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400">
                      <span>
                        My Selected Answer:{" "}
                        <strong className="text-slate-900 dark:text-slate-100">
                          {selected || "Unanswered"}
                        </strong>
                      </span>
                      <span>
                        Correct Answer:{" "}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {q.correct_answer}
                        </strong>
                      </span>
                    </div>

                    {q.explanation ? (
                      <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          Explanation:{" "}
                        </span>
                        <MathText text={q.explanation} />
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
