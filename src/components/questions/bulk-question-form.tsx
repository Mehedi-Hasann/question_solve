"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, Layers } from "lucide-react";
import { bulkCreateQuestionsAction } from "@/app/actions/questions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/toast-provider";
import type { DifficultyLevel, QuestionType, Subject } from "@/types/database";

interface DraftQuestionRow {
  id: string;
  question_text: string;
  question_type: QuestionType;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string;
  difficulty: DifficultyLevel;
  topic: string;
}

function createEmptyDraft(): DraftQuestionRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    question_text: "",
    question_type: "mcq",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    correct_answer: "A",
    explanation: "",
    difficulty: "medium",
    topic: "",
  };
}

export function BulkQuestionForm({
  subjects,
  topicsBySubject,
  defaultSubjectId,
}: {
  subjects: Subject[];
  topicsBySubject: Record<string, string[]>;
  defaultSubjectId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [subjectId, setSubjectId] = useState(defaultSubjectId || subjects[0]?.id || "");
  const [rows, setRows] = useState<DraftQuestionRow[]>([createEmptyDraft(), createEmptyDraft()]);
  const [saving, setSaving] = useState(false);

  const updateRow = (id: string, patch: Partial<DraftQuestionRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      toast({ title: "Please select a subject", type: "error" });
      return;
    }

    const nonEmpty = rows.filter((r) => r.question_text.trim().length > 0);
    if (nonEmpty.length === 0) {
      toast({ title: "Enter at least one question", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const payload = nonEmpty.map((r) => ({
        subject_id: subjectId,
        question_text: r.question_text,
        question_type: r.question_type,
        option_a: r.question_type === "mcq" ? r.option_a : null,
        option_b: r.question_type === "mcq" ? r.option_b : null,
        option_c: r.question_type === "mcq" ? r.option_c : null,
        option_d: r.question_type === "mcq" ? r.option_d : null,
        correct_answer: r.correct_answer,
        explanation: r.explanation || null,
        difficulty: r.difficulty,
        topic: r.topic || null,
      }));

      const res = await bulkCreateQuestionsAction(payload);
      if (!res.ok) {
        toast({ title: "Bulk save failed", description: res.error, type: "error" });
        return;
      }

      toast({
        title: `Saved ${res.insertedCount} questions`,
        description: "All questions were permanently stored in Supabase.",
        type: "success",
      });
      router.push(`/subjects/${subjectId}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="border-b border-slate-100 dark:border-slate-800">
        <CardTitle className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          Bulk Question Entry
        </CardTitle>
        <CardDescription>
          Add multiple questions under one subject and save them together in a single batch.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={handleSaveAll} className="space-y-6">
          <div className="max-w-md">
            <Label htmlFor="bulk-subject">Target Subject *</Label>
            <Select
              id="bulk-subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <datalist id={`bulk-topics-${subjectId}`}>
            {(topicsBySubject[subjectId] ?? []).map((topic) => (
              <option key={topic} value={topic} />
            ))}
          </datalist>

          <div className="space-y-4">
            {rows.map((row, idx) => (
              <div
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Question #{idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <Select
                      value={row.question_type}
                      onChange={(e) => {
                        const t = e.target.value as QuestionType;
                        updateRow(row.id, {
                          question_type: t,
                          correct_answer: t === "mcq" ? "A" : "",
                        });
                      }}
                      className="h-8 w-28 text-xs"
                    >
                      <option value="mcq">MCQ</option>
                      <option value="written">Written</option>
                    </Select>
                    <Select
                      value={row.difficulty}
                      onChange={(e) =>
                        updateRow(row.id, { difficulty: e.target.value as DifficultyLevel })
                      }
                      className="h-8 w-28 text-xs"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </Select>
                    {rows.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                        aria-label={`Remove question ${idx + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <Textarea
                  rows={2}
                  placeholder="Enter question text..."
                  value={row.question_text}
                  onChange={(e) => updateRow(row.id, { question_text: e.target.value })}
                  className="min-h-[68px]"
                />

                {row.question_type === "mcq" ? (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                    <Input
                      placeholder="Option A"
                      value={row.option_a}
                      onChange={(e) => updateRow(row.id, { option_a: e.target.value })}
                    />
                    <Input
                      placeholder="Option B"
                      value={row.option_b}
                      onChange={(e) => updateRow(row.id, { option_b: e.target.value })}
                    />
                    <Input
                      placeholder="Option C"
                      value={row.option_c}
                      onChange={(e) => updateRow(row.id, { option_c: e.target.value })}
                    />
                    <Input
                      placeholder="Option D"
                      value={row.option_d}
                      onChange={(e) => updateRow(row.id, { option_d: e.target.value })}
                    />
                    <Select
                      value={row.correct_answer}
                      onChange={(e) => updateRow(row.id, { correct_answer: e.target.value })}
                    >
                      <option value="A">Answer: A</option>
                      <option value="B">Answer: B</option>
                      <option value="C">Answer: C</option>
                      <option value="D">Answer: D</option>
                    </Select>
                  </div>
                ) : (
                  <Textarea
                    rows={2}
                    placeholder="Model / reference answer..."
                    value={row.correct_answer}
                    onChange={(e) => updateRow(row.id, { correct_answer: e.target.value })}
                    className="min-h-[64px]"
                  />
                )}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Input
                    list={`bulk-topics-${subjectId}`}
                    placeholder="Topic / Chapter (optional)"
                    value={row.topic}
                    onChange={(e) => updateRow(row.id, { topic: e.target.value })}
                  />
                  <Input
                    placeholder="Explanation (optional)"
                    value={row.explanation}
                    onChange={(e) => updateRow(row.id, { explanation: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRows((prev) => [...prev, createEmptyDraft()])}
            >
              <Plus className="h-4 w-4" />
              Add Another Row
            </Button>

            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save All Questions
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
