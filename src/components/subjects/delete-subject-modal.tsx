"use client";

import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { deleteSubjectAction } from "@/app/actions/subjects";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/toast-provider";
import type { SubjectWithStats } from "@/types/database";

interface DeleteSubjectModalProps {
  open: boolean;
  onClose: () => void;
  subject: SubjectWithStats | null;
  otherSubjects: SubjectWithStats[];
  onDeleted?: () => void;
}

export function DeleteSubjectModal({
  open,
  onClose,
  subject,
  otherSubjects,
  onDeleted,
}: DeleteSubjectModalProps) {
  const { toast } = useToast();
  const [strategy, setStrategy] = useState<"delete" | "move">("move");
  const [targetSubjectId, setTargetSubjectId] = useState<string>("");
  const [deleting, setDeleting] = useState(false);

  if (!subject) return null;

  const hasQuestions = subject.question_count > 0;
  const availableTargets = otherSubjects.filter((s) => s.id !== subject.id);
  const effectiveTarget = targetSubjectId || availableTargets[0]?.id || "";

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const moveToSubjectId =
        hasQuestions && strategy === "move" && effectiveTarget ? effectiveTarget : null;

      const res = await deleteSubjectAction(subject.id, { moveToSubjectId });
      if (!res.ok) {
        toast({ title: "Delete failed", description: res.error, type: "error" });
        return;
      }

      toast({
        title: "Subject deleted",
        description: moveToSubjectId
          ? `Moved ${subject.question_count} questions and deleted "${subject.name}".`
          : `Deleted "${subject.name}".`,
        type: "success",
      });
      onClose();
      onDeleted?.();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete Subject"
      description="Confirm permanent removal of this subject."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div>
            <p className="font-semibold">Are you sure you want to delete &ldquo;{subject.name}&rdquo;?</p>
            {hasQuestions ? (
              <p className="mt-1 text-xs leading-relaxed">
                This subject currently holds <strong>{subject.question_count}</strong> saved{" "}
                {subject.question_count === 1 ? "question" : "questions"}. Choose what to do with them:
              </p>
            ) : (
              <p className="mt-1 text-xs">This subject has 0 questions and can be safely removed.</p>
            )}
          </div>
        </div>

        {hasQuestions ? (
          <div className="space-y-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
            {availableTargets.length > 0 ? (
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="deleteStrategy"
                  checked={strategy === "move"}
                  onChange={() => setStrategy("move")}
                  className="mt-1"
                />
                <div className="flex-1">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Move {subject.question_count} questions to another subject (Recommended)
                  </span>
                  {strategy === "move" ? (
                    <div className="mt-2">
                      <Label htmlFor="move-target" className="text-xs">
                        Destination Subject
                      </Label>
                      <Select
                        id="move-target"
                        value={effectiveTarget}
                        onChange={(e) => setTargetSubjectId(e.target.value)}
                      >
                        {availableTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.question_count} Qs)
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}
                </div>
              </label>
            ) : null}

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="radio"
                name="deleteStrategy"
                checked={strategy === "delete" || availableTargets.length === 0}
                onChange={() => setStrategy("delete")}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-medium text-rose-700 dark:text-rose-400">
                  Permanently delete the subject and all {subject.question_count} questions
                </span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This action cannot be undone. Past exam history snapshots remain preserved.
                </p>
              </div>
            </label>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={handleDelete} loading={deleting}>
            {hasQuestions && strategy === "move" && availableTargets.length > 0
              ? "Move Questions & Delete"
              : "Delete Subject"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
