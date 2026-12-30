import { BrandMonogram } from "@/components/Icons";

interface BrandHeaderProps {
  compact?: boolean;
}

export function BrandHeader({ compact = false }: BrandHeaderProps) {
  if (compact) {
    return (
      <header className="w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-3 px-4 py-3.5 sm:px-6">
          <BrandMonogram className="h-9 w-9 shrink-0 shadow-sm" />
          <div className="min-w-0">
            <p className="font-display text-base font-bold tracking-[0.04em] text-[#0B1D33] leading-tight">
              MUTHA&apos;ALLIM KERALA
            </p>
            <p className="text-xs font-medium text-slate-500 leading-tight mt-0.5">
              Official Student Identity Verification
            </p>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="flex flex-col items-center text-center">
      <div className="relative mb-5">
        <BrandMonogram className="h-16 w-16 shadow-[0_12px_30px_-8px_rgba(11,29,51,0.38)]" />
      </div>
      <div className="inline-flex items-center gap-2 rounded-full border border-[#B59449]/30 bg-[#0B1D33]/[0.03] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B1D33]/80 mb-3">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
        Official Verification Portal
      </div>
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[0.04em] text-[#0B1D33] leading-tight">
        MUTHA&apos;ALLIM KERALA
      </h1>
      <p className="mt-2 text-sm sm:text-base font-medium text-slate-600">
        Official Student Identity Verification
      </p>
    </header>
  );
}
