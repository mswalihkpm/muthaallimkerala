export function VerificationSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Verifying student ID card"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_18px_50px_-24px_rgba(11,29,51,0.2)]"
    >
      {/* Top status bar skeleton */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="mk-skeleton h-6 w-6 rounded-full" />
          <div className="mk-skeleton h-4 w-32 rounded-md" />
        </div>
        <div className="mk-skeleton h-6 w-16 rounded-full" />
      </div>

      {/* Portrait & name skeleton */}
      <div className="flex flex-col items-center px-6 pt-7 pb-6 text-center sm:px-8">
        <div className="mk-skeleton h-36 w-28 sm:h-40 sm:w-32 rounded-2xl" />
        <div className="mk-skeleton mt-5 h-6 w-52 max-w-full rounded-md" />
        <div className="mk-skeleton mt-2.5 h-4 w-36 max-w-full rounded-md" />
      </div>

      {/* Detail rows skeleton */}
      <div className="border-t border-slate-100 px-6 py-5 sm:px-8">
        <div className="space-y-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4">
              <div className="mk-skeleton h-3.5 w-24 rounded" />
              <div className="mk-skeleton h-4 w-36 sm:w-44 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Institution strip skeleton */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-3.5 flex justify-center">
        <div className="mk-skeleton h-3.5 w-48 rounded" />
      </div>

      <span className="sr-only">Checking student verification status…</span>
    </div>
  );
}
