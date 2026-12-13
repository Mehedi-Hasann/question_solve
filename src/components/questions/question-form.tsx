"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Eye, Lock, Unlock, Save, PlusCircle } from "lucide-react";
import {
  checkDuplicateQuestionAction,
  createQuestionAction,
  updateQuestionAction,
} from "@/app/actions/questions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { MathText } from "@/components/math-text";
import { useToast } from "@/components/toast-provider";
import type { DifficultyLevel, Question, QuestionType, Subject } from "@/types/database";

interface QuestionFormProps {
  subjects: Subject[];
  topicsBySubject: Record<string, string[]>;
  initialQuestion?: Question | null;
  defaultSubjectId?: string;
}

export function QuestionForm({
  subjects,
  topicsBySubject,
  initialQuestion,
  defaultSubjectId,
}: QuestionFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isEditing = Boolean(initialQuestion);

  const [subjectId, setSubjectId] = useState(
    initialQuestion?.subject_id || defaultSubjectId || subjects[0]?.id || ""
  );
  const [subjectLocked, setSubjectLocked] = useState(isEditing);
  const [questionType, setQuestionType] = useState<QuestionType>(
    initialQuestion?.question_type ?? "mcq"
  );
  const [questionText, setQuestionText] = useState(initialQuestion?.question_text ?? "");
  const [optionA, setOptionA] = useState(initialQuestion?.option_a ?? "");
  const [optionB, setOptionB] = useState(initialQuestion?.option_b ?? "");
  const [optionC, setOptionC] = useState(initialQuestion?.option_c ?? "");
  const [optionD, setOptionD] = useState(initialQuestion?.option_d ?? "");
  const [correctAnswer, setCorrectAnswer] = useState(
    initialQuestion?.correct_answer ?? (initialQuestion?.question_type === "written" ? "" : "A")
  );
  const [explanation, setExplanation] = useState(initialQuestion?.explanation ?? "");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    initialQuestion?.difficulty ?? "medium"
  );
  const [topic, setTopic] = useState(initialQuestion?.topic ?? "");
  const [showPreview, setShowPreview] = useState(false);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [saving, setSaving] = useState(false);

  // Debounced duplicate detection check
  useEffect(() => {
    const trimmed = questionText.trim();
    const timer = setTimeout(async () => {
      if (trimmed.length < 4 || !subjectId) {
        setDuplicateCount(0);
        return;
      }
      try {
        const res = await checkDuplicateQuestionAction(
          subjectId,
          trimmed,
          initialQuestion?.id
        );
        setDuplicateCount(res.matchCount);
      } catch {
        setDuplicateCount(0);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [subjectId, questionText, initialQuestion?.id]);

  const handleTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === "mcq" && !["A", "B", "C", "D"].includes(correctAnswer.toUpperCase())) {
      setCorrectAnswer("A");
    } else if (nextType === "written" && ["A", "B", "C", "D"].includes(correctAnswer)) {
      setCorrectAnswer("");
    }
  };

  const resetForNext = () => {
    setQuestionText("");
    setOptionA("");
    setOptionB("");
    setOptionC("");
    setOptionD("");
    setCorrectAnswer(questionType === "mcq" ? "A" : "");
    setExplanation("");
    setDuplicateCount(0);
  };

  const submitQuestion = async (addAnother: boolean) => {
    if (!subjectId) {
      toast({ title: "Please select a subject", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subject_id: subjectId,
        question_text: questionText,
        question_type: questionType,
        option_a: questionType === "mcq" ? optionA : null,
        option_b: questionType === "mcq" ? optionB : null,
        option_c: questionType === "mcq" ? optionC : null,
        option_d: questionType === "mcq" ? optionD : null,
        correct_answer: correctAnswer,
        explanation: explanation || null,
        difficulty,
        topic: topic || null,
      };

      const res = isEditing && initialQuestion
        ? await updateQuestionAction(initialQuestion.id, payload)
        : await createQuestionAction(payload);

      if (!res.ok) {
        toast({ title: "Save failed", description: res.error, type: "error" });
        return;
      }

      toast({
        title: isEditing ? "Question updated" : "Question saved permanently",
        description: isEditing
          ? "Changes saved to your database."
          : "Stored in Supabase PostgreSQL.",
        type: "success",
      });

      if (isEditing) {
        router.push(`/subjects/${subjectId}`);
        router.refresh();
      } else if (addAnother) {
        resetForNext();
        router.refresh();
      } else {
        router.push(`/subjects/${subjectId}`);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <CardTitle>{isEditing ? "Edit Question" : "Question Details"}</CardTitle>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Supports Bengali &amp; English Unicode text and LaTeX math (e.g.{" "}
            <code className="font-mono">$x^2 + y^2 = r^2$</code> or{" "}
            <code className="font-mono">$$\frac{"{a}"}{"{b}"}$$</code>).
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowPreview((p) => !p)}
        >
          <Eye className="h-4 w-4" />
          {showPreview ? "Hide Math Preview" : "Math Preview"}
        </Button>
      </CardHeader>

      <CardContent className="pt-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(false);
          }}
          className="space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="q-subject" className="mb-0">
                  Subject *
                </Label>
                {isEditing ? (
                  <button
                    type="button"
                    onClick={() => setSubjectLocked((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                  >
                    {subjectLocked ? (
                      <>
                        <Lock className="h-3 w-3" /> Unlock to move subject
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3 w-3" /> Lock original subject
                      </>
                    )}
                  </button>
                ) : null}
              </div>
              <Select
                id="q-subject"
                value={subjectId}
                disabled={subjectLocked}
                onChange={(e) => setSubjectId(e.target.value)}
                required
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              {isEditing && subjectLocked ? (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Subject is locked to prevent accidental reassignment while editing.
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="q-type">Question Type *</Label>
              <Select
                id="q-type"
                value={questionType}
                onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
              >
                <option value="mcq">MCQ (Multiple Choice)</option>
                <option value="written">Written / Descriptive</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="q-difficulty">Difficulty Level *</Label>
              <Select
                id="q-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              >
                <option value="easy">Easy (সহজ)</option>
                <option value="medium">Medium (মধ্যম)</option>
                <option value="hard">Hard (কঠিন)</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="q-topic">Topic or Chapter (Optional)</Label>
              <Input
                id="q-topic"
                list={`question-topics-${subjectId}`}
                placeholder="e.g., সমাস, Tense, মুক্তিযুদ্ধ, Algebra"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
              <datalist id={`question-topics-${subjectId}`}>
                {(topicsBySubject[subjectId] ?? []).map((subjectTopic) => (
                  <option key={subjectTopic} value={subjectTopic} />
                ))}
              </datalist>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Topics are grouped within this subject. Choose an existing topic or type a new one.
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="q-text">Question *</Label>
            <Textarea
              id="q-text"
              required
              rows={3}
              placeholder="Write your question in Bengali, English, or include LaTeX math like $a^2 + b^2 = c^2$..."
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
            />

            {duplicateCount > 0 ? (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Duplicate Warning:</strong> {duplicateCount} identical question
                  {duplicateCount > 1 ? "s" : ""} already exist in this subject. Please verify before
                  saving.
                </span>
              </div>
            ) : null}

            {showPreview && questionText.trim() ? (
              <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 text-sm dark:border-blue-900/50 dark:bg-blue-950/30">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Live Rendered Preview
                </p>
                <MathText text={questionText} />
              </div>
            ) : null}
          </div>

          {questionType === "mcq" ? (
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="opt-a">Option A *</Label>
                  <Input
                    id="opt-a"
                    required
                    placeholder="Option A"
                    value={optionA}
                    onChange={(e) => setOptionA(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="opt-b">Option B *</Label>
                  <Input
                    id="opt-b"
                    required
                    placeholder="Option B"
                    value={optionB}
                    onChange={(e) => setOptionB(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="opt-c">Option C *</Label>
                  <Input
                    id="opt-c"
                    required
                    placeholder="Option C"
                    value={optionC}
                    onChange={(e) => setOptionC(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="opt-d">Option D *</Label>
                  <Input
                    id="opt-d"
                    required
                    placeholder="Option D"
                    value={optionD}
                    onChange={(e) => setOptionD(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="q-correct-mcq">Correct Option *</Label>
                <div className="grid grid-cols-4 gap-2 sm:max-w-xs">
                  {(["A", "B", "C", "D"] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCorrectAnswer(key)}
                      className={`h-10 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                        correctAnswer.toUpperCase() === key
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>

              {showPreview && (optionA || optionB || optionC || optionD) ? (
                <div className="grid gap-2 sm:grid-cols-2 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                  {[
                    ["A", optionA],
                    ["B", optionB],
                    ["C", optionC],
                    ["D", optionD],
                  ].map(([k, val]) => (
                    <div key={k} className="rounded-lg bg-white p-2 dark:bg-slate-900">
                      <span className="font-bold mr-1.5">{k}.</span>
                      <MathText text={val} />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div>
              <Label htmlFor="q-correct-written">Model / Reference Answer *</Label>
              <Textarea
                id="q-correct-written"
                required
                rows={4}
                placeholder="Write the model/reference answer for self-review after exams..."
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
              />
            </div>
          )}

          <div>
            <Label htmlFor="q-explanation">Explanation (Optional)</Label>
            <Textarea
              id="q-explanation"
              rows={3}
              placeholder="Add solution steps, notes, or references (supports math expressions)..."
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
            />
            {showPreview && explanation.trim() ? (
              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
                <MathText text={explanation} />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={saving}>
              Cancel
            </Button>
            {!isEditing ? (
              <Button
                type="button"
                variant="secondary"
                loading={saving}
                onClick={() => submitQuestion(true)}
              >
                <PlusCircle className="h-4 w-4" />
                Save &amp; Add Another
              </Button>
            ) : null}
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              {isEditing ? "Save Changes" : "Save Question"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
