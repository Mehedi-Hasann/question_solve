"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { SubjectCard } from "@/components/subjects/subject-card";
import { SubjectFormModal } from "@/components/subjects/subject-form-modal";
import { DeleteSubjectModal } from "@/components/subjects/delete-subject-modal";
import type { SubjectWithStats } from "@/types/database";

interface SubjectsManagerProps {
  subjects: SubjectWithStats[];
  heading?: string;
  subheading?: string;
  showSearch?: boolean;
  canManage: boolean;
}

export function SubjectsManager({
  subjects,
  heading = "Subjects",
  subheading = "Click any subject to browse, search, edit, or test its question collection.",
  showSearch = true,
  canManage,
}: SubjectsManagerProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectWithStats | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<SubjectWithStats | null>(null);

  const filtered = query.trim()
    ? subjects.filter(
        (s) =>
          s.name.toLowerCase().includes(query.toLowerCase()) ||
          (s.description ?? "").toLowerCase().includes(query.toLowerCase())
      )
    : subjects;

  const refresh = () => router.refresh();

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {heading} ({subjects.length})
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showSearch ? (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Filter subjects..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          ) : null}
          {canManage ? (
            <Button
              onClick={() => {
                setEditingSubject(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Subject
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title={query ? "No matching subjects" : "No subjects yet"}
          description={
            query
              ? "Try a different search keyword."
              : "Create your first subject to start storing questions."
          }
          action={
            canManage && !query ? (
              <Button
                onClick={() => {
                  setEditingSubject(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Subject
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onEdit={
                canManage
                  ? (sub) => {
                      setEditingSubject(sub);
                      setFormOpen(true);
                    }
                  : undefined
              }
              onDelete={canManage ? (sub) => setDeletingSubject(sub) : undefined}
            />
          ))}
        </div>
      )}

      {canManage ? (
        <SubjectFormModal
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingSubject(null);
          }}
          editingSubject={editingSubject}
          onSaved={refresh}
        />
      ) : null}

      {canManage ? (
        <DeleteSubjectModal
          open={Boolean(deletingSubject)}
          onClose={() => setDeletingSubject(null)}
          subject={deletingSubject}
          otherSubjects={subjects}
          onDeleted={refresh}
        />
      ) : null}
    </section>
  );
}
