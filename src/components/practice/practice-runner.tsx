"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Shuffle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Eye,
  Sparkles,
} from "lucide-react";
import { DIFFICULTY_META } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { MathText } from "@/components/math-text";
import { useToast } from "@/components/toast-provider";
import { cn } from "@/lib/utils";
import type { Question, SubjectWithStats } from "@/types/database";

export function PracticeRunner({
  subjects,
  defaultSubjectId,
}: {
  subjects: SubjectWithStats[];
  defaultSubjectId?: string;
}) {
  const { toast } = useToast();
  const initialSubject =
    subjects.find((s) => s.id === defaultSubjectId)?.id ||
    subjects.find((s) => s.question_count > 0)?.id ||
    subjects[0]?.id ||
    "";

  const [subjectId, setSubjectId] = useState(initialSubject);
  const [difficulty, setDifficulty] = useState("all");
  const [questionType, setQuestionType] = useState("all");

  const [questions, setQuestions] = useState<Question[]>([]);
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [revealedWritten, setRevealedWritten] = useState(false);

  const [attemptedCount, setAttemptedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const startPractice = async () => {
    if (!subjectId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ subjectId });
      if (difficulty !== "all") params.set("difficulty", difficulty);
      if (questionType !== "all") params.set("questionType", questionType);

      const res = await fetch(`/api/practice/questions?${params.toString()}`);
      const data = (await res.json()) as { questions?: Question[]; error?: string };

      if (!res.ok) {
        toast({ title: "Could not load practice questions", description: data.error, type: "error" });
        return;
      }

      const list = data.questions ?? [];
      if (list.length === 0) {
        toast({
          title: "No questions available",
          description: "No stored questions match your selected subject and filters.",
          type: "warning",
        });
        return;
      }

      setQuestions(list);
      setIndex(0);
      setSelectedOption(null);
      setRevealedWritten(false);
      setAttemptedCount(0);
      setCorrectCount(0);
      setActive(true);
    } finally {
      setLoading(false);
    }
  };

  const current = questions[index];
  const isFinished = active && index >= questions.length;

  const handleSelectMcq = (optKey: string) => {
    if (selectedOption || !current) return;
    setSelectedOption(optKey);
    setAttemptedCount((c) => c + 1);
    if (optKey.toUpperCase() === current.correct_answer.toUpperCase()) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    setSelectedOption(null);
    setRevealedWritten(false);
    setIndex((i) => i + 1);
  };

  if (!active) {
    const selectedSubject = subjects.find((s) => s.id === subjectId);
    return (
      <Card className="max-w-2xl">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800">
          <CardTitle className="flex items-center gap-2">
            <Shuffle className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            Random Practice Setup
          </CardTitle>
          <CardDescription>
            Practice random questions with instant correctness feedback and explanations.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div>
            <Label htmlFor="prac-subj">Subject</Label>
            <Select
              id="prac-subj"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.question_count} Qs)
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="prac-diff">Difficulty</Label>
              <Select
                id="prac-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="prac-type">Question Type</Label>
              <Select
                id="prac-type"
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
              >
                <option value="all">All Types</option>
                <option value="mcq">MCQ Only</option>
                <option value="written">Written Only</option>
              </Select>
            </div>
          </div>

          {selectedSubject && selectedSubject.question_count === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
              This subject currently has 0 questions.{" "}
              <Link
                href={`/questions/new?subjectId=${selectedSubject.id}`}
                className="font-semibold underline"
              >
                Add questions first
              </Link>
              .
            </div>
          ) : null}

          <div className="flex justify-end pt-2">
            <Button
              size="lg"
              loading={loading}
              disabled={!selectedSubject || selectedSubject.question_count === 0}
              onClick={startPractice}
            >
              <Sparkles className="h-4 w-4" />
              Start Random Practice
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isFinished || !current) {
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    return (
      <EmptyState
        icon={<CheckCircle2 className="h-7 w-7 text-emerald-500" />}
        title="Practice Session Complete!"
        description={`You completed ${questions.length} question(s)${
          attemptedCount > 0 ? ` with ${correctCount}/${attemptedCount} (${accuracy}%) MCQ accuracy.` : "."
        }`}
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={startPractice} loading={loading}>
              <RotateCcw className="h-4 w-4" />
              Restart Random Practice
            </Button>
            <Button variant="outline" onClick={() => setActive(false)}>
              Change Subject
            </Button>
          </div>
        }
      />
    );
  }

  const diff = DIFFICULTY_META[current.difficulty];
  const isMcq = current.question_type === "mcq";
  const hasAnsweredMcq = Boolean(selectedOption);
  const isPickedCorrect =
    hasAnsweredMcq && selectedOption?.toUpperCase() === current.correct_answer.toUpperCase();

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <span>
            Question {index + 1} of {questions.length}
          </span>
          {attemptedCount > 0 ? (
            <Badge variant="success">
              Score: {correctCount}/{attemptedCount}
            </Badge>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={startPractice} loading={loading}>
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setActive(false)}>
            Setup
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isMcq ? "info" : "outline"}>{isMcq ? "MCQ" : "Written"}</Badge>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                diff.badgeClass
              )}
            >
              {diff.label}
            </span>
            {current.topic ? <Badge variant="default">{current.topic}</Badge> : null}
          </div>

          <div className="text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
            <MathText text={current.question_text} />
          </div>

          {isMcq ? (
            <div className="space-y-3">
              {(
                [
                  ["A", current.option_a],
                  ["B", current.option_b],
                  ["C", current.option_c],
                  ["D", current.option_d],
                ] as const
              ).map(([optKey, optText]) => {
                const isRight = current.correct_answer.toUpperCase() === optKey;
                const isPicked = selectedOption === optKey;

                let stateClass =
                  "border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-blue-600";

                if (hasAnsweredMcq) {
                  if (isRight) {
                    stateClass =
                      "border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100";
                  } else if (isPicked) {
                    stateClass =
                      "border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/50 dark:text-rose-100";
                  } else {
                    stateClass = "border-slate-200 opacity-60 dark:border-slate-800";
                  }
                }

                return (
                  <button
                    key={optKey}
                    type="button"
                    disabled={hasAnsweredMcq}
                    onClick={() => handleSelectMcq(optKey)}
                    className={cn(
                      "flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all cursor-pointer disabled:cursor-default",
                      stateClass
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {optKey}
                    </span>
                    <span className="flex-1 text-sm sm:text-base pt-0.5">
                      <MathText text={optText} />
                    </span>
                    {hasAnsweredMcq && isRight ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    ) : hasAnsweredMcq && isPicked && !isRight ? (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              {!revealedWritten ? (
                <Button variant="secondary" onClick={() => setRevealedWritten(true)}>
                  <Eye className="h-4 w-4" />
                  Reveal Model Answer &amp; Explanation
                </Button>
              ) : null}
            </div>
          )}

          {/* Instant Feedback Panel */}
          {(hasAnsweredMcq || revealedWritten) && (
            <div
              className={cn(
                "rounded-2xl border p-4 space-y-2.5",
                isMcq
                  ? isPickedCorrect
                    ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40"
                    : "border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/40"
                  : "border-blue-200 bg-blue-50/70 dark:border-blue-900/60 dark:bg-blue-950/40"
              )}
            >
              {isMcq ? (
                <div className="flex items-center gap-2 text-sm font-bold">
                  {isPickedCorrect ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-800 dark:text-emerald-200">
                        Correct Answer!
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                      <span className="text-rose-800 dark:text-rose-200">
                        Incorrect — Correct answer is {current.correct_answer}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <div className="text-sm">
                  <p className="font-semibold text-blue-900 dark:text-blue-200 mb-1">
                    Model / Reference Answer:
                  </p>
                  <MathText text={current.correct_answer} />
                </div>
              )}

              {current.explanation ? (
                <div className="pt-2 border-t border-slate-200/70 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Explanation:{" "}
                  </span>
                  <MathText text={current.explanation} />
                </div>
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button onClick={handleNext} disabled={isMcq && !hasAnsweredMcq}>
              {index + 1 >= questions.length ? "Finish Session" : "Next Question"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
