"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  BookOpen,
  CheckCircle2,
} from "lucide-react";
import { DIFFICULTY_META } from "@/lib/constants";
import { deleteQuestionAction } from "@/app/actions/questions";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { MathText } from "@/components/math-text";
import { ImportExportModal } from "@/components/questions/import-export-modal";
import { useToast } from "@/components/toast-provider";
import { cn, formatDate } from "@/lib/utils";
import type { Question, Subject } from "@/types/database";

interface QuestionBankExplorerProps {
  questions: Question[];
  subjects: Subject[];
  totalCount: number;
  page: number;
  totalPages: number;
  fixedSubjectId?: string;
  canManage: boolean;
  topics?: string[];
  initialFilters: {
    subjectId: string;
    topic: string;
    search: string;
    difficulty: string;
    questionType: string;
    sort: string;
  };
}

export function QuestionBankExplorer({
  questions,
  subjects,
  totalCount,
  page,
  totalPages,
  fixedSubjectId,
  canManage,
  topics = [],
  initialFilters,
}: QuestionBankExplorerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [searchInput, setSearchInput] = useState(initialFilters.search);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [deletingQuestion, setDeletingQuestion] = useState<Question | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importExportOpen, setImportExportOpen] = useState(false);

  const updateParams = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === "all") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });
    if (!("page" in updates)) {
      params.delete("page");
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ search: searchInput.trim(), page: "1" });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDelete = async () => {
    if (!deletingQuestion) return;
    setDeleting(true);
    try {
      const res = await deleteQuestionAction(deletingQuestion.id);
      if (!res.ok) {
        toast({ title: "Delete failed", description: res.error, type: "error" });
        return;
      }
      toast({ title: "Question deleted", type: "success" });
      setDeletingQuestion(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter & Action Toolbar */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search questions, topics, or explanations (Bengali / English)..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button type="submit" variant="secondary">
                Search
              </Button>
            </form>

            {canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => setImportExportOpen(true)}>
                  <FileSpreadsheet className="h-4 w-4" />
                  Import / Export
                </Button>
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {!fixedSubjectId ? (
              <Select
                aria-label="Filter by subject"
                value={initialFilters.subjectId}
                onChange={(e) => updateParams({ subjectId: e.target.value })}
              >
                <option value="all">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            ) : null}

            {fixedSubjectId ? (
              <Select
                aria-label="Filter by topic"
                value={initialFilters.topic}
                onChange={(e) => updateParams({ topic: e.target.value })}
              >
                <option value="all">All Topics</option>
                {topics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </Select>
            ) : null}

            <Select
              aria-label="Filter by difficulty"
              value={initialFilters.difficulty}
              onChange={(e) => updateParams({ difficulty: e.target.value })}
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy (সহজ)</option>
              <option value="medium">Medium (মধ্যম)</option>
              <option value="hard">Hard (কঠিন)</option>
            </Select>

            {!fixedSubjectId ? (
              <Select
                aria-label="Filter by question type"
                value={initialFilters.questionType}
                onChange={(e) => updateParams({ questionType: e.target.value })}
              >
                <option value="all">All Types (MCQ &amp; Written)</option>
                <option value="mcq">MCQ Only</option>
                <option value="written">Written Only</option>
              </Select>
            ) : null}

            {!fixedSubjectId ? (
              <Select
                aria-label="Sort questions"
                value={initialFilters.sort}
                onChange={(e) => updateParams({ sort: e.target.value })}
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="difficulty_asc">Sort: Easy to Hard</option>
                <option value="difficulty_desc">Sort: Hard to Easy</option>
              </Select>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Summary Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
        <span>
          Showing <strong>{questions.length}</strong> of <strong>{totalCount}</strong> stored{" "}
          {totalCount === 1 ? "question" : "questions"}
        </span>
        {totalPages > 1 ? (
          <span>
            Page {page} of {totalPages}
          </span>
        ) : null}
      </div>

      {/* Questions List */}
      {questions.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No questions found"
          description={
            initialFilters.search ||
            initialFilters.topic !== "all" ||
            initialFilters.difficulty !== "all" ||
            initialFilters.questionType !== "all"
              ? "Try clearing your search or filters to view stored questions."
              : "To add questions, open the relevant subject and use its Add Question option."
          }
        />
      ) : (
        <div className="space-y-4">
          {questions.map((q, index) => {
            const diff = DIFFICULTY_META[q.difficulty];
            const isExpanded = Boolean(expandedIds[q.id]);
            const displayIndex = (page - 1) * 15 + index + 1;

            return (
              <Card key={q.id} className="overflow-hidden">
                <CardContent className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-slate-100 px-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        #{displayIndex}
                      </span>
                      {q.subject ? (
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                          style={{ backgroundColor: q.subject.color }}
                        >
                          {q.subject.name}
                        </span>
                      ) : null}
                      <Badge variant={q.question_type === "mcq" ? "info" : "outline"}>
                        {q.question_type === "mcq" ? "MCQ" : "Written"}
                      </Badge>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                          diff.badgeClass
                        )}
                      >
                        {diff.label}
                      </span>
                      {q.topic ? <Badge variant="default">{q.topic}</Badge> : null}
                    </div>

                    {canManage ? (
                      <div className="flex items-center gap-1">
                        <Link href={`/questions/${q.id}/edit`}>
                          <Button variant="ghost" size="sm" title="Edit question">
                            <Edit2 className="h-4 w-4" />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                          onClick={() => setDeletingQuestion(q)}
                          title="Delete question"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="hidden sm:inline">Delete</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  <div className="text-base font-medium text-slate-900 dark:text-slate-100">
                    <MathText text={q.question_text} />
                  </div>

                  {q.question_type === "mcq" ? (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {(
                        [
                          ["A", q.option_a],
                          ["B", q.option_b],
                          ["C", q.option_c],
                          ["D", q.option_d],
                        ] as const
                      ).map(([optKey, optText]) => {
                        const isCorrect =
                          isExpanded && q.correct_answer.toUpperCase() === optKey;
                        return (
                          <div
                            key={optKey}
                            className={cn(
                              "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm",
                              isCorrect
                                ? "border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                                : "border-slate-200/80 bg-slate-50/50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300"
                            )}
                          >
                            <span className="font-bold shrink-0">{optKey}.</span>
                            <div className="min-w-0 flex-1">
                              <MathText text={optText} />
                            </div>
                            {isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => toggleExpand(q.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-4 w-4" />
                          Hide Answer &amp; Explanation
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-4 w-4" />
                          Show Answer &amp; Explanation
                        </>
                      )}
                    </button>
                    <span className="text-[11px] text-slate-400">
                      Saved {formatDate(q.created_at)}
                    </span>
                  </div>

                  {isExpanded ? (
                    <div className="space-y-2 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/30">
                      <div>
                        <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                          Correct Answer:{" "}
                        </span>
                        <span className="text-slate-900 dark:text-slate-100">
                          <MathText text={q.correct_answer} />
                        </span>
                      </div>
                      {q.explanation ? (
                        <div className="pt-1 border-t border-emerald-200/60 dark:border-emerald-900/50 text-slate-700 dark:text-slate-300">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            Explanation:{" "}
                          </span>
                          <MathText text={q.explanation} />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => updateParams({ page: String(page - 1) })}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: String(page + 1) })}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Question"
        description="Are you sure you want to permanently delete this question from your database? Past exam history snapshots will remain preserved."
        confirmLabel="Delete Question"
      />

      {canManage ? (
        <ImportExportModal
          open={importExportOpen}
          onClose={() => setImportExportOpen(false)}
          subjects={subjects}
          currentSubjectId={fixedSubjectId || initialFilters.subjectId}
        />
      ) : null}
    </div>
  );
}
