export function SkeletonBlock({className = 'h-4 w-full'}: {className?: string}) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-[var(--sf-surface-muted)] ${className}`}
    />
  );
}

export function TrackCardSkeleton() {
  return (
    <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5">
      <SkeletonBlock className="aspect-square w-full rounded-lg mb-3" />
      <SkeletonBlock className="h-4 w-3/4 mb-2" />
      <SkeletonBlock className="h-3 w-1/2" />
    </div>
  );
}

export function TrackRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg">
      <SkeletonBlock className="h-10 w-10 rounded-md shrink-0" />
      <div className="flex-1 min-w-0 space-y-1.5">
        <SkeletonBlock className="h-3.5 w-44" />
        <SkeletonBlock className="h-3 w-28" />
      </div>
      <SkeletonBlock className="h-3.5 w-12 shrink-0" />
    </div>
  );
}
