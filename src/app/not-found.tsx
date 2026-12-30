import Link from "next/link";
import { BrandHeader } from "@/components/BrandHeader";
import { QrScanIcon, ShieldAlertIcon } from "@/components/Icons";

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <BrandHeader compact />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-[0_18px_50px_-24px_rgba(11,29,51,0.2)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B1D33] text-white">
            <ShieldAlertIcon className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-xl font-extrabold text-[#0B1D33]">
            Page Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            The requested verification page could not be found. Please scan a valid
            student ID card QR code.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0B1D33] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132B49]"
            >
              <QrScanIcon className="h-4 w-4" />
              <span>Scan Student Card</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
