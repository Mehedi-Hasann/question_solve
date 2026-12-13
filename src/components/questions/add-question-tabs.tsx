"use client";

import React, { useState } from "react";
import { FilePlus2, Layers } from "lucide-react";
import { QuestionForm } from "@/components/questions/question-form";
import { BulkQuestionForm } from "@/components/questions/bulk-question-form";
import { cn } from "@/lib/utils";
import type { Subject } from "@/types/database";

export function AddQuestionTabs({
  subjects,
  defaultSubjectId,
}: {
  subjects: Subject[];
  defaultSubjectId?: string;
}) {
  const [mode, setMode] = useState<"single" | "bulk">("single");

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode("single")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer",
            mode === "single"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          )}
        >
          <FilePlus2 className="h-4 w-4" />
          Single Question
        </button>
        <button
          type="button"
          onClick={() => setMode("bulk")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer",
            mode === "bulk"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          )}
        >
          <Layers className="h-4 w-4" />
          Bulk Entry
        </button>
      </div>

      {mode === "single" ? (
        <QuestionForm subjects={subjects} defaultSubjectId={defaultSubjectId} />
      ) : (
        <BulkQuestionForm subjects={subjects} defaultSubjectId={defaultSubjectId} />
      )}
    </div>
  );
}
