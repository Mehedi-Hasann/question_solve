import React from "react";

export function PageLoadingSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: cards }).map((_, idx) => (
          <div key={idx} className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        ))}
      </div>
    </div>
  );
}
