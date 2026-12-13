"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Send,
  CheckCircle2,
  Circle,
  AlertTriangle,
} from "lucide-react";
import { saveExamAnswerAction, submitExamAction } from "@/app/actions/exams";
import { DIFFICULTY_META } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MathText } from "@/components/math-text";
import { useToast } from "@/components/toast-provider";
import { cn, formatDuration } from "@/lib/utils";
import type { Exam, ExamQuestionWithAnswer } from "@/types/database";

interface ExamRunnerProps {
  exam: Exam;
  questions: ExamQuestionWithAnswer[];
}

export function ExamRunner({ exam, questions }: ExamRunnerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>(() => {
    const initial: Record<string, string | null> = {};
    for (const q of questions) {
      initial[q.id] = q.answer?.selected_answer ?? null;
    }
    return initial;
  });

  const totalAllowedSeconds = Math.max(60, exam.duration_minutes * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const elapsed = Math.floor((Date.now() - new Date(exam.started_at).getTime()) / 1000);
    return Math.max(0, totalAllowedSeconds - Math.max(0, elapsed));
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);
  const answersRef = useRef(answers);
  const questionRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleQuestions = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top)
          );
        const activeQuestion = visibleQuestions[0];
        if (activeQuestion) {
          setCurrentIndex(Number(activeQuestion.target.getAttribute("data-question-index")));
        }
      },
      { rootMargin: "-15% 0px -70% 0px" }
    );

    questionRefs.current.forEach((question) => {
      if (question) observer.observe(question);
    });

    return () => observer.disconnect();
  }, [questions.length]);

  const performSubmit = useCallback(
    async (isAuto: boolean) => {
      if (submitting) return;
      setSubmitting(true);
      try {
        const elapsedSeconds = Math.min(
          totalAllowedSeconds,
          Math.max(1, Math.floor((Date.now() - new Date(exam.started_at).getTime()) / 1000))
        );

        const res = await submitExamAction({
          examId: exam.id,
          answers: answersRef.current,
          timeTakenSeconds: elapsedSeconds,
        });

        if (!res.ok) {
          toast({ title: "Submission failed", description: res.error, type: "error" });
          setSubmitting(false);
          return;
        }

        toast({
          title: isAuto ? "Time expired — Exam submitted" : "Examination submitted!",
          description: "Viewing your score and detailed answer review.",
          type: isAuto ? "warning" : "success",
        });
        router.push(`/exams/${exam.id}/result`);
        router.refresh();
      } catch {
        toast({ title: "Unexpected submission error", type: "error" });
        setSubmitting(false);
      }
    },
    [exam.id, exam.started_at, router, submitting, toast, totalAllowedSeconds]
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - new Date(exam.started_at).getTime()) / 1000);
      const left = Math.max(0, totalAllowedSeconds - Math.max(0, elapsed));
      setRemainingSeconds(left);

      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        clearInterval(timer);
        performSubmit(true);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [exam.started_at, performSubmit, totalAllowedSeconds]);

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.id]?.trim())).length,
    [answers, questions]
  );
  const unansweredCount = questions.length - answeredCount;

  const goToQuestion = (index: number) => {
    setCurrentIndex(index);
    questionRefs.current[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSelectMcq = async (
    question: ExamQuestionWithAnswer,
    optionKey: "A" | "B" | "C" | "D"
  ) => {
    const nextVal = answers[question.id] === optionKey ? null : optionKey;
    setAnswers((prev) => ({ ...prev, [question.id]: nextVal }));
    await saveExamAnswerAction({
      examId: exam.id,
      examQuestionId: question.id,
      selectedAnswer: nextVal,
    });
  };

  const handleWrittenChange = (questionId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: val }));
  };

  const handleWrittenBlur = async (questionId: string) => {
    const val = answersRef.current[questionId]?.trim() || null;
    await saveExamAnswerAction({
      examId: exam.id,
      examQuestionId: questionId,
      selectedAnswer: val,
    });
  };

  if (questions.length === 0) return null;

  const isLowTime = remainingSeconds <= 60;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12">
        {/* Question Area */}
        <div className="order-last space-y-4 lg:order-first lg:col-span-8">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {exam.subject_name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {answeredCount} of {questions.length} answered
              </p>
            </div>
            <div
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-mono font-bold",
                isLowTime
                  ? "border-rose-300 bg-rose-50 text-rose-700 animate-pulse dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                  : "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              )}
            >
              <Clock className="h-4 w-4" />
              <span>{formatDuration(remainingSeconds)}</span>
            </div>
          </div>

          {questions.map((question, idx) => {
            const diff = DIFFICULTY_META[question.difficulty];
            return (
              <div
                key={question.id}
                id={`exam-question-${idx + 1}`}
                data-question-index={idx}
                ref={(element) => {
                  questionRefs.current[idx] = element;
                }}
                className="scroll-mt-6"
              >
                <Card>
                  <CardContent className="space-y-6 p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                          Question {idx + 1} of {questions.length}
                        </span>
                        <Badge variant={question.question_type === "mcq" ? "info" : "outline"}>
                          {question.question_type === "mcq" ? "MCQ" : "Written"}
                        </Badge>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                            diff.badgeClass
                          )}
                        >
                          {diff.label}
                        </span>
                        {question.topic ? (
                          <Badge variant="default">{question.topic}</Badge>
                        ) : null}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {question.marks} Mark
                      </span>
                    </div>

                    <div className="text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100 sm:text-lg">
                      <MathText text={question.question_text} />
                    </div>

                    {question.question_type === "mcq" ? (
                      <div className="space-y-3">
                        {(
                          [
                            ["A", question.option_a],
                            ["B", question.option_b],
                            ["C", question.option_c],
                            ["D", question.option_d],
                          ] as const
                        ).map(([optKey, optText]) => {
                          const selected = answers[question.id] === optKey;
                          return (
                            <button
                              key={optKey}
                              type="button"
                              onClick={() => handleSelectMcq(question, optKey)}
                              className={cn(
                                "flex w-full cursor-pointer items-start gap-3.5 rounded-xl border p-4 text-left transition-all",
                                selected
                                  ? "border-blue-600 bg-blue-50/80 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/50"
                                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700 dark:hover:bg-slate-900"
                              )}
                            >
                              <span
                                className={cn(
                                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                                  selected
                                    ? "bg-blue-600 text-white"
                                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                )}
                              >
                                {optKey}
                              </span>
                              <span className="flex-1 pt-0.5 text-sm text-slate-800 dark:text-slate-200 sm:text-base">
                                <MathText text={optText} />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label
                          htmlFor={`answer-${question.id}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                        >
                          Your Written Answer
                        </label>
                        <Textarea
                          id={`answer-${question.id}`}
                          rows={6}
                          placeholder="Type your detailed answer here (Bengali, English, or notes). Written answers are shown separately for manual review after submission."
                          value={answers[question.id] ?? ""}
                          onChange={(e) => handleWrittenChange(question.id, e.target.value)}
                          onBlur={() => handleWrittenBlur(question.id)}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}

          <Card className="lg:hidden">
            <CardContent className="space-y-3 p-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {unansweredCount > 0
                  ? `${unansweredCount} question(s) unanswered.`
                  : "All questions answered."}
              </p>
              <Button
                variant="primary"
                onClick={() => setConfirmOpen(true)}
                disabled={submitting}
                className="w-full"
              >
                <Send className="h-4 w-4" />
                Submit Exam
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Question Navigation Palette */}
        <div className="hidden space-y-4 lg:sticky lg:top-4 lg:z-20 lg:order-last lg:col-span-4 lg:block lg:self-start">
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Question Navigator
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    Answered ({answeredCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Circle className="h-3.5 w-3.5 text-slate-400" />
                    Unanswered ({unansweredCount})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const isAnswered = Boolean(answers[q.id]?.trim());
                  const isCurrent = idx === currentIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      aria-label={`Go to question ${idx + 1}`}
                      aria-current={isCurrent ? "true" : undefined}
                      className={cn(
                        "h-10 rounded-xl text-xs font-bold transition-all cursor-pointer border",
                        isCurrent && "ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-slate-900",
                        isAnswered
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800"
                      )}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {unansweredCount > 0 ? (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    You still have {unansweredCount} unanswered{" "}
                    {unansweredCount === 1 ? "question" : "questions"}.
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {exam.subject_name}
                </p>
                <h1 className="mt-1 break-words text-base font-bold text-slate-900 dark:text-white">
                  {exam.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-mono font-bold",
                    isLowTime
                      ? "border-rose-300 bg-rose-50 text-rose-700 animate-pulse dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                      : "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  )}
                >
                  <Clock className="h-4 w-4" />
                  <span>{formatDuration(remainingSeconds)}</span>
                </div>

                <Button
                  variant="primary"
                  onClick={() => setConfirmOpen(true)}
                  disabled={submitting}
                  className="flex-1"
                >
                  <Send className="h-4 w-4" />
                  Submit Exam
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => performSubmit(false)}
        loading={submitting}
        variant="primary"
        title="Submit Examination?"
        description={`You have answered ${answeredCount} of ${questions.length} questions (${unansweredCount} unanswered). Once submitted, MCQ answers are graded immediately and saved to your Exam History.`}
        confirmLabel="Submit Exam"
      />
    </div>
  );
}
