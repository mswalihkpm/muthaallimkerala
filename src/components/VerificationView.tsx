"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandHeader } from "@/components/BrandHeader";
import {
  AlertTriangleIcon,
  ClockIcon,
  QrScanIcon,
  RefreshIcon,
  ShieldAlertIcon,
  ShieldXIcon,
} from "@/components/Icons";
import { VerificationCard } from "@/components/VerificationCard";
import { VerificationSkeleton } from "@/components/VerificationSkeleton";
import {
  fetchVerification,
  formatVerificationStatusLabel,
  type VerificationResult,
} from "@/lib/verification-api";

interface VerificationViewProps {
  token: string | null;
}

function formatCheckedTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

interface StatusPanelProps {
  tone: "red" | "amber" | "slate";
  badgeLabel: string;
  title: string;
  message: string;
  icon: "revoked" | "inactive" | "failed" | "rate_limited" | "error";
}

function StatusPanel({ tone, badgeLabel, title, message, icon }: StatusPanelProps) {
  const palette = {
    red: {
      border: "border-red-200/90",
      headerBg: "bg-red-50 border-red-200/80",
      iconBg: "bg-red-600 text-white",
      pill: "border-red-300 bg-white text-red-700",
      title: "text-red-900",
    },
    amber: {
      border: "border-amber-200/90",
      headerBg: "bg-amber-50 border-amber-200/80",
      iconBg: "bg-amber-500 text-white",
      pill: "border-amber-300 bg-white text-amber-800",
      title: "text-amber-950",
    },
    slate: {
      border: "border-slate-200/90",
      headerBg: "bg-slate-50 border-slate-200/80",
      iconBg: "bg-[#0B1D33] text-white",
      pill: "border-slate-300 bg-white text-slate-700",
      title: "text-[#0B1D33]",
    },
  }[tone];

  const renderIcon = () => {
    switch (icon) {
      case "revoked":
        return <ShieldXIcon className="h-7 w-7" />;
      case "inactive":
        return <AlertTriangleIcon className="h-7 w-7" />;
      case "rate_limited":
        return <ClockIcon className="h-7 w-7" />;
      default:
        return <ShieldAlertIcon className="h-7 w-7" />;
    }
  };

  return (
    <section
      role="alert"
      className={`mk-fade-up overflow-hidden rounded-2xl border bg-white shadow-[0_18px_50px_-24px_rgba(11,29,51,0.2)] ${palette.border}`}
    >
      <div className={`flex items-center justify-end border-b px-5 py-3 ${palette.headerBg}`}>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] ${palette.pill}`}
        >
          {badgeLabel}
        </span>
      </div>

      <div className="flex flex-col items-center px-6 py-9 text-center sm:px-8 sm:py-10">
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ${palette.iconBg}`}
        >
          {renderIcon()}
        </div>

        <h1 className={`mt-5 font-display text-xl sm:text-2xl font-extrabold tracking-tight ${palette.title}`}>
          {title}
        </h1>
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
          {message}
        </p>
      </div>
    </section>
  );
}

export function VerificationView({ token }: VerificationViewProps) {
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(token));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const activeAbortRef = useRef<AbortController | null>(null);

  const loadStatus = useCallback(
    async (isManualRefresh: boolean) => {
      if (!token) {
        return;
      }

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const nextResult = await fetchVerification(token, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) {
          return;
        }
        setResult(nextResult);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setResult({
          kind: "network_error",
          message:
            "Unable to connect to the verification service. Please check your internet connection and try again.",
          checkedAt: new Date().toISOString(),
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [token],
  );

  useEffect(() => {
    if (!token) {
      return;
    }
    void loadStatus(false);
    return () => {
      activeAbortRef.current?.abort();
    };
  }, [token, loadStatus]);

  const handleRefresh = useCallback(() => {
    void loadStatus(true);
  }, [loadStatus]);

  const isBusy = loading || isRefreshing;
  const secondaryButtonLabel =
    result?.kind === "rate_limited" ||
    result?.kind === "server_error" ||
    result?.kind === "network_error"
      ? "Retry"
      : "Refresh Status";

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <BrandHeader compact />

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
        {!token ? (
          <StatusPanel
            tone="red"
            badgeLabel="INVALID QR"
            title="Verification Failed"
            message="This QR verification code is not in a valid format. Please scan an official student ID card again."
            icon="failed"
          />
        ) : loading && !result ? (
          <VerificationSkeleton />
        ) : result?.kind === "success" ? (
          <VerificationCard payload={result.data} />
        ) : result?.kind === "revoked" ? (
          <StatusPanel
            tone="red"
            badgeLabel={formatVerificationStatusLabel(result.verificationStatus)}
            title="Card Revoked"
            message={result.message}
            icon="revoked"
          />
        ) : result?.kind === "inactive" ? (
          <StatusPanel
            tone="amber"
            badgeLabel={formatVerificationStatusLabel(result.verificationStatus)}
            title="Card Inactive"
            message={result.message}
            icon="inactive"
          />
        ) : result?.kind === "invalid" || result?.kind === "not_found" ? (
          <StatusPanel
            tone="red"
            badgeLabel={result.kind === "invalid" ? "INVALID CODE" : "NOT FOUND"}
            title="Verification Failed"
            message={result.message}
            icon="failed"
          />
        ) : result?.kind === "rate_limited" ? (
          <StatusPanel
            tone="amber"
            badgeLabel="RATE LIMITED"
            title="Please Wait a Moment"
            message="Please wait a minute and try again."
            icon="rate_limited"
          />
        ) : result?.kind === "server_error" || result?.kind === "network_error" ? (
          <StatusPanel
            tone="slate"
            badgeLabel={result.kind === "network_error" ? "OFFLINE" : "UNAVAILABLE"}
            title="Unable to Verify Right Now"
            message={result.message}
            icon="error"
          />
        ) : (
          <VerificationSkeleton />
        )}

        {result && !loading && (
          <p className="mt-4 text-center text-xs font-medium text-slate-500 tabular-nums">
            Last checked at {formatCheckedTime(result.checkedAt)}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B1D33] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_22px_-12px_rgba(11,29,51,0.55)] transition-all duration-150 hover:bg-[#132B49] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1D33]"
          >
            <QrScanIcon className="h-4 w-4 shrink-0" />
            <span>Scan Another Card</span>
          </Link>

          {token && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isBusy}
              className="inline-flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B1D33] shadow-sm transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1D33]"
            >
              <RefreshIcon
                className={`h-4 w-4 shrink-0 ${isBusy ? "animate-spin" : ""}`}
              />
              <span>{isBusy ? "Checking…" : secondaryButtonLabel}</span>
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
