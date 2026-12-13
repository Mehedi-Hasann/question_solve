"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Play, Shuffle, ListOrdered, AlertCircle } from "lucide-react";
import { createExamAction } from "@/app/actions/exams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/toast-provider";
import type { DifficultyLevel, SubjectWithStats } from "@/types/database";

interface ExamConfigFormProps {
  subjects: SubjectWithStats[];
  topicsBySubject: Record<string, string[]>;
  defaultSubjectId?: string;
  defaultTopic?: string;
  defaultDurationMinutes: number;
}

export function ExamConfigForm({
  subjects,
  topicsBySubject,
  defaultSubjectId,
  defaultTopic,
  defaultDurationMinutes,
}: ExamConfigFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const subjectsWithQuestions = subjects.filter((s) => s.question_count > 0);
  const initialSubject =
    subjects.find((s) => s.id === defaultSubjectId)?.id ||
    subjectsWithQuestions[0]?.id ||
    subjects[0]?.id ||
    "";

  const [subjectId, setSubjectId] = useState(initialSubject);
  const initialTopic =
    defaultTopic && (topicsBySubject[initialSubject] ?? []).includes(defaultTopic)
      ? defaultTopic
      : "all";
  const [includeAllTopics, setIncludeAllTopics] = useState(initialTopic === "all");
  const [selectedTopics, setSelectedTopics] = useState<string[]>(
    initialTopic === "all" ? [] : [initialTopic]
  );
  const [title, setTitle] = useState("");
  const [questionCount, setQuestionCount] = useState(20);
  const [includeAll, setIncludeAll] = useState(initialTopic !== "all");
  const [durationMinutes, setDurationMinutes] = useState(defaultDurationMinutes || 20);
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | DifficultyLevel>("all");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<"all" | "mcq" | "written">("all");
  const [selectionMode, setSelectionMode] = useState<"random" | "sequential">("sequential");
  const [starting, setStarting] = useState(false);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === subjectId) ?? null,
    [subjects, subjectId]
  );

  const availableEstimate = useMemo(() => {
    if (!selectedSubject) return 0;
    if (questionTypeFilter === "mcq") return selectedSubject.mcq_count;
    if (questionTypeFilter === "written") return selectedSubject.written_count;
    if (difficultyFilter === "easy") return selectedSubject.easy_count;
    if (difficultyFilter === "medium") return selectedSubject.medium_count;
    if (difficultyFilter === "hard") return selectedSubject.hard_count;
    return selectedSubject.question_count;
  }, [selectedSubject, difficultyFilter, questionTypeFilter]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      toast({ title: "Please select a subject", type: "error" });
      return;
    }
    if (!includeAllTopics && selectedTopics.length === 0) {
      toast({ title: "Please select at least one topic", type: "error" });
      return;
    }

    setStarting(true);
    try {
      const res = await createExamAction({
        subject_id: subjectId,
        topics: includeAllTopics ? undefined : selectedTopics,
        title: title.trim() || undefined,
        question_count: questionCount,
        include_all: includeAllTopics ? includeAll : true,
        duration_minutes: durationMinutes,
        difficulty_filter: difficultyFilter,
        question_type_filter: questionTypeFilter,
        selection_mode: selectionMode,
      });

      if (!res.ok) {
        toast({ title: "Cannot start examination", description: res.error, type: "error" });
        return;
      }

      toast({ title: "Examination started!", description: "Good luck!", type: "success" });
      router.push(`/exams/${res.examId}`);
    } finally {
      setStarting(false);
    }
  };

  return (
    <Card className="max-w-3xl">
      <CardHeader className="border-b border-slate-100 dark:border-slate-800">
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          Configure Examination
        </CardTitle>
        <CardDescription>
          Questions are pulled directly from your permanent database for the selected subject.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-6">
        <form onSubmit={handleStart} className="space-y-5">
          <div>
            <Label htmlFor="exam-subject">Select Subject *</Label>
            <Select
              id="exam-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setIncludeAllTopics(true);
                setSelectedTopics([]);
              }}
              required
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.question_count} {s.question_count === 1 ? "question" : "questions"})
                </option>
              ))}
            </Select>
            {selectedSubject && selectedSubject.question_count === 0 ? (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>This subject has 0 questions stored yet. Open it to add questions.</span>
                </div>
                <Link
                  href={`/subjects/${selectedSubject.id}`}
                  className="font-semibold underline shrink-0"
                >
                  Open Subject
                </Link>
              </div>
            ) : selectedSubject ? (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Available: <strong>{selectedSubject.question_count}</strong> total (
                {selectedSubject.mcq_count} MCQ, {selectedSubject.written_count} Written ·{" "}
                {selectedSubject.easy_count} Easy, {selectedSubject.medium_count} Medium,{" "}
                {selectedSubject.hard_count} Hard)
              </p>
            ) : null}
          </div>

          <div>
            <Label>Topics / Chapters</Label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeAllTopics}
                onChange={(e) => {
                  setIncludeAllTopics(e.target.checked);
                  if (e.target.checked) {
                    setSelectedTopics([]);
                  } else {
                    setIncludeAll(true);
                    setDifficultyFilter("all");
                    setQuestionTypeFilter("all");
                  }
                }}
                className="h-4 w-4 accent-blue-600"
              />
              Include all topics in this subject
            </label>

            {!includeAllTopics ? (
              <div className="mt-3 space-y-3">
                {(topicsBySubject[subjectId] ?? []).length > 0 ? (
                  <>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select one or more topics. Every question from those topics will be included.
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(topicsBySubject[subjectId] ?? []).map((subjectTopic, index) => {
                        const checked = selectedTopics.includes(subjectTopic);
                        return (
                          <label
                            key={subjectTopic}
                            htmlFor={`exam-topic-${index}`}
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm transition-colors ${
                              checked
                                ? "border-blue-400 bg-blue-50/70 dark:border-blue-700 dark:bg-blue-950/40"
                                : "border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
                            }`}
                          >
                            <input
                              id={`exam-topic-${index}`}
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedTopics((current) =>
                                  checked
                                    ? current.filter((topic) => topic !== subjectTopic)
                                    : [...current, subjectTopic]
                                )
                              }
                              className="h-4 w-4 shrink-0 accent-blue-600"
                            />
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {subjectTopic}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {selectedTopics.length === 0 ? (
                      <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        Select at least one topic to continue.
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedTopics.length} topic(s) selected · all matching questions will be
                        included.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This subject has no topics yet. Add questions with topic names first.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <div>
            <Label htmlFor="exam-title">Exam Title (Optional)</Label>
            <Input
              id="exam-title"
              placeholder={
                selectedSubject
                  ? `${selectedSubject.name}${
                      !includeAllTopics && selectedTopics.length > 0
                        ? ` — ${selectedTopics.length} Topic${selectedTopics.length === 1 ? "" : "s"}`
                        : ""
                    } Examination`
                  : "e.g., Weekly Mock Test #1"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="exam-count">Number of Questions</Label>
              <Input
                id="exam-count"
                type="number"
                min={1}
                max={500}
                disabled={includeAll || !includeAllTopics}
                value={questionCount}
                onChange={(e) => setQuestionCount(Math.max(1, Number(e.target.value) || 1))}
              />
              <label className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAll || !includeAllTopics}
                  disabled={!includeAllTopics}
                  onChange={(e) => setIncludeAll(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Include all available matching questions
              </label>
            </div>

            <div>
              <Label htmlFor="exam-duration">Exam Duration (Minutes)</Label>
              <Input
                id="exam-duration"
                type="number"
                min={1}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value) || 1))}
              />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Exam auto-submits when countdown reaches 00:00.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="exam-diff">Difficulty Level</Label>
              <Select
                id="exam-diff"
                value={difficultyFilter}
                disabled={!includeAllTopics}
                onChange={(e) => setDifficultyFilter(e.target.value as "all" | DifficultyLevel)}
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy (সহজ)</option>
                <option value="medium">Medium (মধ্যম)</option>
                <option value="hard">Hard (কঠিন)</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="exam-qtype">Question Format</Label>
              <Select
                id="exam-qtype"
                value={questionTypeFilter}
                disabled={!includeAllTopics}
                onChange={(e) => setQuestionTypeFilter(e.target.value as "all" | "mcq" | "written")}
              >
                <option value="all">All Types (MCQ + Written)</option>
                <option value="mcq">MCQ Only (Auto-Graded)</option>
                <option value="written">Written Only (Manual Review)</option>
              </Select>
            </div>
          </div>

          <div>
            <Label>Question Order</Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelectionMode("random")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  selectionMode === "random"
                    ? "border-blue-600 bg-blue-50/70 text-blue-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-100"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                }`}
              >
                <Shuffle className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Random Questions</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Shuffles questions uniquely each time
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectionMode("sequential")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  selectionMode === "sequential"
                    ? "border-blue-600 bg-blue-50/70 text-blue-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-100"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                }`}
              >
                <ListOrdered className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Sequential Order</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Follows chronological stored order
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="submit"
              size="lg"
              disabled={
                !selectedSubject ||
                availableEstimate === 0 ||
                (!includeAllTopics && selectedTopics.length === 0)
              }
              loading={starting}
            >
              <Play className="h-4 w-4" />
              Start Examination
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
