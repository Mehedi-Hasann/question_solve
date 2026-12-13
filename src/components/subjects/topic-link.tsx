import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";

export function TopicLink({
  subjectId,
  topic,
}: {
  subjectId: string;
  topic: string;
}) {
  return (
    <Link
      href={`/subjects/${subjectId}?topic=${encodeURIComponent(topic)}`}
      aria-label={`Open ${topic} topic`}
      className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/30"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-blue-600 dark:bg-slate-800 dark:text-blue-400">
        <BookOpen className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 break-words text-sm font-medium text-slate-800 dark:text-slate-100">
        {topic}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
    </Link>
  );
}
