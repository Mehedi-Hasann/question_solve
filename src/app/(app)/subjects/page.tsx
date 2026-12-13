import React, { Suspense } from "react";
import { getSubjectsWithStats } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { SubjectsManager } from "@/components/subjects/subjects-manager";
import { PageLoadingSkeleton } from "@/components/ui/page-skeleton";

export const metadata = {
  title: "All Subjects",
};

async function SubjectsContent() {
  const [subjects, { user }] = await Promise.all([getSubjectsWithStats(), requireUser()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Subject Management
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Organize your question bank into subjects. Editing a subject safely preserves all of its
          questions.
        </p>
      </div>

      <SubjectsManager
        subjects={subjects}
        canManage={user.role === "admin"}
        heading="Your Subjects"
        subheading="Manage subject names, colors, icons, or open a subject's question collection."
      />
    </div>
  );
}

export default function SubjectsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <SubjectsContent />
    </Suspense>
  );
}
