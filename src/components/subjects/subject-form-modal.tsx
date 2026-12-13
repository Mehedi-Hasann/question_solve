"use client";

import React, { useState } from "react";
import { SUBJECT_COLORS, SUBJECT_ICONS } from "@/lib/constants";
import { createSubjectAction, updateSubjectAction } from "@/app/actions/subjects";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SubjectIcon } from "@/components/subject-icon";
import { useToast } from "@/components/toast-provider";
import { cn } from "@/lib/utils";
import type { Subject } from "@/types/database";

interface SubjectFormModalProps {
  open: boolean;
  onClose: () => void;
  editingSubject?: Subject | null;
  onSaved?: () => void;
}

function SubjectFormInner({
  onClose,
  editingSubject,
  onSaved,
}: Omit<SubjectFormModalProps, "open">) {
  const { toast } = useToast();
  const [name, setName] = useState(editingSubject?.name ?? "");
  const [description, setDescription] = useState(editingSubject?.description ?? "");
  const [color, setColor] = useState<string>(editingSubject?.color || SUBJECT_COLORS[1].value);
  const [icon, setIcon] = useState<string>(editingSubject?.icon || "BookOpen");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({ title: "Subject name is required", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const result = editingSubject
        ? await updateSubjectAction(editingSubject.id, { name, description, color, icon })
        : await createSubjectAction({ name, description, color, icon });

      if (!result.ok) {
        toast({ title: "Save failed", description: result.error, type: "error" });
        return;
      }

      toast({
        title: editingSubject ? "Subject updated" : "Subject created",
        description: editingSubject
          ? "Subject details updated without affecting existing questions."
          : `"${result.data.name}" has been added to your question bank.`,
        type: "success",
      });
      onClose();
      onSaved?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="subject-name">Subject Name (Bengali or English) *</Label>
        <Input
          id="subject-name"
          required
          placeholder="e.g., বাংলাদেশ বিষয়াবলি or Physics"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div>
        <Label htmlFor="subject-desc">Description (Optional)</Label>
        <Textarea
          id="subject-desc"
          rows={2}
          placeholder="Topics or syllabus covered in this subject..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="min-h-[72px]"
        />
      </div>

      <div>
        <Label>Accent Color</Label>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColor(c.value)}
              title={c.label}
              aria-label={`Select color ${c.label}`}
              className={cn(
                "h-8 w-8 rounded-full transition-transform cursor-pointer",
                color === c.value
                  ? "scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900"
                  : "hover:scale-105"
              )}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      </div>

      <div>
        <Label>Icon</Label>
        <div className="grid grid-cols-6 gap-2">
          {SUBJECT_ICONS.map((ic) => (
            <button
              key={ic}
              type="button"
              onClick={() => setIcon(ic)}
              className={cn(
                "flex h-10 items-center justify-center rounded-xl border transition-colors cursor-pointer",
                icon === ic
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-300"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              )}
            >
              <SubjectIcon name={ic} className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {editingSubject ? "Save Changes" : "Create Subject"}
        </Button>
      </div>
    </form>
  );
}

export function SubjectFormModal({
  open,
  onClose,
  editingSubject,
  onSaved,
}: SubjectFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSubject ? "Edit Subject" : "Add New Subject"}
      description={
        editingSubject
          ? "Renaming or customizing a subject preserves all of its stored questions."
          : "Create a new subject folder to organize your questions."
      }
    >
      {open ? (
        <SubjectFormInner
          key={editingSubject?.id ?? "new-subject"}
          editingSubject={editingSubject}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </Modal>
  );
}
