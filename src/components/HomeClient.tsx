"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BrandHeader } from "@/components/BrandHeader";
import {
  LockIcon,
  QrScanIcon,
  ShieldCheckIcon,
} from "@/components/Icons";
import { buildVerificationPath } from "@/lib/qr-token";

const QrScannerModal = dynamic(
  () => import("@/components/QrScannerModal").then((mod) => mod.QrScannerModal),
  { ssr: false },
);

const TRUST_ITEMS = [
  {
    icon: ShieldCheckIcon,
    title: "Official Records",
    description: "Verified live against authorized institutional student records.",
  },
  {
    icon: LockIcon,
    title: "No Login Required",
    description: "Open read-only verification available to anyone with a valid card.",
  },
  {
    icon: QrScanIcon,
    title: "Minimal Data Shown",
    description: "Displays only essential identity fields required for verification.",
  },
] as const;

export function HomeClient() {
  const router = useRouter();
  const [scannerOpen, setScannerOpen] = useState(false);

  const handleOpenScanner = useCallback(() => {
    setScannerOpen(true);
  }, []);

  const handleCloseScanner = useCallback(() => {
    setScannerOpen(false);
  }, []);

  const handleTokenScanned = useCallback(
    (token: string) => {
      setScannerOpen(false);
      router.push(buildVerificationPath(token));
    },
    [router],
  );

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
      <div className="mk-fade-up">
        <BrandHeader />

        <section
          aria-label="Scan student ID card"
          className="mt-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_18px_50px_-24px_rgba(11,29,51,0.22)]"
        >
          <div className="h-1.5 w-full bg-[#0B1D33]" aria-hidden="true" />

          <div className="p-6 sm:p-9 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200/90 bg-[#F6F8FB] text-[#0B1D33]">
              <QrScanIcon className="h-8 w-8" />
            </div>

            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1D33]">
              Verify a Student ID Card
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              Position the QR code printed on the student&apos;s official ID card
              within the camera frame to confirm its current verification status.
            </p>

            <div className="mt-7">
              <button
                type="button"
                onClick={handleOpenScanner}
                className="inline-flex w-full sm:w-auto sm:min-w-[260px] min-h-[54px] cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#0B1D33] px-7 py-3.5 text-base font-semibold text-white shadow-[0_10px_24px_-10px_rgba(11,29,51,0.55)] transition-all duration-150 hover:bg-[#132B49] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1D33]"
              >
                <QrScanIcon className="h-5 w-5 shrink-0" />
                <span>Scan Student Card</span>
              </button>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Supports both current and previously issued student ID QR cards.
            </p>
          </div>
        </section>

        <section
          aria-label="Verification assurance"
          className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex sm:flex-col items-start gap-3 sm:gap-2 rounded-xl border border-slate-200/80 bg-white/85 p-4 shadow-[0_1px_2px_rgba(11,29,51,0.03)]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B1D33]/[0.06] text-[#0B1D33]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[#0B1D33]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </section>
      </div>

      {scannerOpen && (
        <QrScannerModal
          onClose={handleCloseScanner}
          onTokenScanned={handleTokenScanned}
        />
      )}
    </main>
  );
}
