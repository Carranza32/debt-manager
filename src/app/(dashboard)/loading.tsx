import React from 'react';

export default function DashboardLoading() {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Cargando contenido"
    >
      {/* Header Skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-xl bg-foreground/[0.08]" />
          <div className="h-4 w-60 max-w-full rounded-lg bg-foreground/[0.05]" />
        </div>
        <div className="h-9 w-28 rounded-xl bg-foreground/[0.08] shrink-0" />
      </div>

      {/* 2-Column Hero Glass Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 apple-frost p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="h-5 w-32 rounded-full bg-foreground/[0.08]" />
            <div className="h-5 w-20 rounded-full bg-foreground/[0.06]" />
          </div>
          <div className="h-10 w-48 rounded-2xl bg-foreground/[0.09]" />
          <div className="h-3 w-full rounded-full bg-foreground/[0.06]" />
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="h-14 rounded-2xl bg-foreground/[0.05]" />
            <div className="h-14 rounded-2xl bg-foreground/[0.05]" />
          </div>
        </div>

        <div className="lg:col-span-5 apple-frost p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-foreground/[0.08] shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-28 rounded-lg bg-foreground/[0.08]" />
              <div className="h-6 w-24 rounded-xl bg-foreground/[0.09]" />
            </div>
          </div>
          <div className="h-10 w-full rounded-xl bg-foreground/[0.06]" />
        </div>
      </div>

      {/* List Rows Skeleton */}
      <div className="apple-frost p-4 sm:p-5 space-y-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-3 rounded-2xl bg-foreground/[0.03] px-4 py-3.5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-foreground/[0.08] shrink-0" />
              <div className="space-y-1.5">
                <div className="h-4 w-32 sm:w-44 rounded-lg bg-foreground/[0.08]" />
                <div className="h-3 w-20 sm:w-28 rounded-md bg-foreground/[0.05]" />
              </div>
            </div>
            <div className="h-5 w-16 rounded-lg bg-foreground/[0.08] shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
