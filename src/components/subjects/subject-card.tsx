"use client";

import React from "react";
import Link from "next/link";
import { Edit2, Trash2, ArrowRight, Plus, ClipboardCheck } from "lucide-react";
import { SubjectIcon } from "@/components/subject-icon";
import { Badge } from "@/components/ui/badge";
import type { SubjectWithStats } from "@/types/database";

interface SubjectCardProps {
  subject: SubjectWithStats;
  onEdit?: (subject: SubjectWithStats) => void;
  onDelete?: (subject: SubjectWithStats) => void;
}

export function SubjectCard({ subject, onEdit, onDelete }: SubjectCardProps) {
  return (
    <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/subjects/${subject.id}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-xs transition-transform group-hover:scale-105"
            style={{ backgroundColor: subject.color }}
          >
            <SubjectIcon name={subject.icon} className="h-5 w-5" />
          </Link>

          <div className="flex items-center gap-1">
            {onEdit ? (
              <button
                type="button"
                onClick={() => onEdit(subject)}
                title="Edit subject"
                aria-label={`Edit ${subject.name}`}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <Edit2 className="h-4 w-4" />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(subject)}
                title="Delete subject"
                aria-label={`Delete ${subject.name}`}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        <Link href={`/subjects/${subject.id}`} className="mt-4 block">
          <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400 line-clamp-2 leading-snug">
            {subject.name}
          </h3>
          {subject.description ? (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {subject.description}
            </p>
          ) : null}
        </Link>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {subject.question_count}
            <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
              {subject.question_count === 1 ? "Question" : "Questions"}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            {subject.mcq_count > 0 ? <Badge variant="info">{subject.mcq_count} MCQ</Badge> : null}
            {subject.written_count > 0 ? (
              <Badge variant="outline">{subject.written_count} Written</Badge>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <Link
              href={`/questions/new?subjectId=${subject.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Q
            </Link>
            {subject.question_count > 0 ? (
              <Link
                href={`/exams/new?subjectId=${subject.id}`}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Exam
              </Link>
            ) : null}
          </div>
          <Link
            href={`/subjects/${subject.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Open
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
