"use client";

import React, { useState } from "react";
import { FilePlus2, Upload } from "lucide-react";
import { QuestionForm } from "@/components/questions/question-form";
import { ImportExportModal } from "@/components/questions/import-export-modal";
import { cn } from "@/lib/utils";
import type { Subject } from "@/types/database";

export function AddQuestionTabs({
  subjects,
  topicsBySubject,
  defaultSubjectId,
}: {
  subjects: Subject[];
  topicsBySubject: Record<string, string[]>;
  defaultSubjectId?: string;
}) {
  const [mode, setMode] = useState<"manual" | "import">("manual");

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode("manual")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer",
            mode === "manual"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          )}
        >
          <FilePlus2 className="h-4 w-4" />
          Manually
        </button>
        <button
          type="button"
          onClick={() => setMode("import")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer",
            mode === "import"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          )}
        >
          <Upload className="h-4 w-4" />
          Import from File
        </button>
      </div>

      {mode === "manual" ? (
        <QuestionForm
          subjects={subjects}
          topicsBySubject={topicsBySubject}
          defaultSubjectId={defaultSubjectId}
        />
      ) : null}

      <ImportExportModal
        open={mode === "import"}
        onClose={() => setMode("manual")}
        subjects={subjects}
        currentSubjectId={defaultSubjectId}
      />
    </div>
  );
}
