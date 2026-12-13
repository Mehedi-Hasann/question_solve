"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload, FileJson, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  parseQuestionsFromCsv,
  parseQuestionsFromJson,
  type ImportParseResult,
} from "@/lib/import-export";
import { importQuestionsAction } from "@/app/actions/questions";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/toast-provider";
import type { Subject } from "@/types/database";

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  currentSubjectId?: string;
}

export function ImportExportModal({
  open,
  onClose,
  subjects,
  currentSubjectId,
}: ImportExportModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [fallbackSubjectId, setFallbackSubjectId] = useState(
    currentSubjectId && currentSubjectId !== "all" ? currentSubjectId : subjects[0]?.id || ""
  );
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [parsed, setParsed] = useState<ImportParseResult | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [importing, setImporting] = useState(false);

  const exportFilterQuery =
    currentSubjectId && currentSubjectId !== "all" ? `&subjectId=${currentSubjectId}` : "";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const text = await file.text();
    const isJson = file.name.toLowerCase().endsWith(".json");
    const result = isJson ? parseQuestionsFromJson(text) : parseQuestionsFromCsv(text);
    setParsed(result);
  };

  const handleImport = async () => {
    if (!parsed || parsed.valid.length === 0) return;
    if (!fallbackSubjectId) {
      toast({ title: "Select a fallback subject", type: "error" });
      return;
    }

    setImporting(true);
    try {
      const res = await importQuestionsAction({
        fallbackSubjectId,
        assignAllToFallbackSubject: fileName.toLowerCase().endsWith(".csv"),
        questions: parsed.valid,
        backupSubjects: parsed.subjects,
        skipDuplicates,
      });

      if (!res.ok) {
        toast({ title: "Import failed", description: res.error, type: "error" });
        return;
      }

      toast({
        title: `Imported ${res.insertedCount} questions`,
        description:
          res.skippedDuplicates > 0
            ? `Skipped ${res.skippedDuplicates} duplicate question(s).`
            : "All questions saved permanently.",
        type: "success",
      });
      setParsed(null);
      setFileName("");
      onClose();
      router.refresh();
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import, Export & Backup"
      description="Export questions as CSV or JSON, import from files, or restore a complete backup."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        {/* Export Section */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Export &amp; Backup
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <a
              href={`/api/export?format=csv${exportFilterQuery}`}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Export CSV
            </a>
            <a
              href={`/api/export?format=json${exportFilterQuery}`}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileJson className="h-4 w-4 text-blue-600" />
              Export JSON
            </a>
            <a
              href="/api/export?format=json&type=backup"
              className="flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
            >
              <Download className="h-4 w-4" />
              Full Backup
            </a>
          </div>
        </div>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Import Section */}
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Import CSV / JSON or Restore Backup
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              CSV columns: <code className="font-mono">subject_name, question_text, question_type, option_a, option_b, option_c, option_d, correct_answer, explanation, difficulty, topic</code>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="import-fallback-subj">Import Subject</Label>
              <Select
                id="import-fallback-subj"
                value={fallbackSubjectId}
                onChange={(e) => setFallbackSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                CSV questions go into the subject selected here. The CSV subject name is ignored;
                topic values are kept as question topics.
              </p>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Skip duplicate questions automatically
              </label>
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-blue-500">
            <Upload className="h-6 w-6 text-slate-400 mb-2" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {fileName || "Choose a .csv or .json file"}
            </span>
            <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Supports UTF-8 Bengali &amp; English text
            </span>
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {parsed ? (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                <span>{parsed.valid.length} valid question(s) ready to import</span>
              </div>
              {parsed.subjects && parsed.subjects.length > 0 ? (
                <p className="text-slate-600 dark:text-slate-400">
                  Backup includes {parsed.subjects.length} subject definition(s); missing subjects will
                  be restored automatically.
                </p>
              ) : null}
              {parsed.errors.length > 0 ? (
                <div className="mt-2 space-y-1 text-rose-600 dark:text-rose-400">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="h-4 w-4" />
                    <span>{parsed.errors.length} row issue(s):</span>
                  </div>
                  <ul className="list-disc pl-5 max-h-24 overflow-y-auto space-y-0.5">
                    {parsed.errors.slice(0, 10).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button
              type="button"
              disabled={!parsed || parsed.valid.length === 0}
              loading={importing}
              onClick={handleImport}
            >
              <Upload className="h-4 w-4" />
              Import {parsed?.valid.length ? `(${parsed.valid.length})` : ""}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
