"use client";

import type { Html5Qrcode } from "html5-qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangleIcon,
  BoltIcon,
  CameraOffIcon,
  CloseIcon,
  QrScanIcon,
  RefreshIcon,
} from "@/components/Icons";
import { extractQrToken } from "@/lib/qr-token";

const READER_ELEMENT_ID = "mk-qr-reader";

type ScannerState =
  | { phase: "starting" }
  | { phase: "scanning" }
  | { phase: "detected" }
  | { phase: "invalid_qr" }
  | { phase: "permission_denied" }
  | { phase: "no_camera" }
  | { phase: "insecure_context" }
  | { phase: "error"; message: string };

interface QrScannerModalProps {
  onClose: () => void;
  onTokenScanned: (token: string) => void;
}

function getErrorName(error: unknown): string {
  if (error instanceof DOMException || error instanceof Error) {
    return error.name;
  }
  if (typeof error === "string") {
    return error;
  }
  return "";
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "";
}

function isPermissionDeniedError(error: unknown): boolean {
  const name = getErrorName(error);
  const message = getErrorMessage(error).toLowerCase();
  return (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    message.includes("permission") ||
    message.includes("not allowed") ||
    message.includes("denied")
  );
}

function isNoCameraError(error: unknown): boolean {
  const name = getErrorName(error);
  const message = getErrorMessage(error).toLowerCase();
  return (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    message.includes("no camera") ||
    message.includes("not found") ||
    message.includes("requested device not found")
  );
}

function isConstraintError(error: unknown): boolean {
  const name = getErrorName(error);
  const message = getErrorMessage(error).toLowerCase();
  return (
    name === "OverconstrainedError" ||
    name === "ConstraintNotSatisfiedError" ||
    message.includes("overconstrained") ||
    message.includes("constraint")
  );
}

function isCameraInUseError(error: unknown): boolean {
  const name = getErrorName(error);
  const message = getErrorMessage(error).toLowerCase();
  return (
    name === "NotReadableError" ||
    name === "TrackStartError" ||
    message.includes("could not start video source") ||
    message.includes("in use")
  );
}

function enforceInlineVideoAttributes(container: HTMLElement | null) {
  if (!container) {
    return;
  }
  const videos = container.querySelectorAll("video");
  videos.forEach((video) => {
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.setAttribute("muted", "true");
    video.setAttribute("autoplay", "true");
    video.muted = true;
    video.playsInline = true;
  });
}

function releaseResidualMediaStreams(container: HTMLElement | null) {
  if (!container) {
    return;
  }
  const videos = container.querySelectorAll("video");
  videos.forEach((video) => {
    const stream = video.srcObject;
    if (stream && "getTracks" in stream && typeof stream.getTracks === "function") {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors during teardown.
        }
      });
    }
    video.srcObject = null;
  });
}

async function teardownInstance(instance: Html5Qrcode | null, container: HTMLElement | null) {
  if (instance) {
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // Scanner may already be stopped or interrupted by OS.
    }
    try {
      instance.clear();
    } catch {
      // Safe to ignore if element was already detached.
    }
  }
  releaseResidualMediaStreams(container);
}

export function QrScannerModal({ onClose, onTokenScanned }: QrScannerModalProps) {
  const [state, setState] = useState<ScannerState>({ phase: "starting" });
  const [attempt, setAttempt] = useState(0);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const readerHostRef = useRef<HTMLDivElement | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const runIdRef = useRef(0);
  const mountedRef = useRef(true);
  const handledScanRef = useRef(false);
  const phaseRef = useRef<ScannerState["phase"]>("starting");

  useEffect(() => {
    phaseRef.current = state.phase;
  }, [state.phase]);

  const stopActiveScanner = useCallback(async () => {
    const current = scannerRef.current;
    scannerRef.current = null;
    setTorchSupported(false);
    setTorchOn(false);
    await teardownInstance(current, readerHostRef.current);
  }, []);

  const handleClose = useCallback(() => {
    runIdRef.current += 1;
    void stopActiveScanner().finally(() => {
      onClose();
    });
  }, [onClose, stopActiveScanner]);

  const handleRestart = useCallback(() => {
    handledScanRef.current = false;
    setTorchSupported(false);
    setTorchOn(false);
    setState({ phase: "starting" });
    setAttempt((prev) => prev + 1);
  }, []);

  const handleToggleTorch = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance || !torchSupported) {
      return;
    }
    try {
      const capabilities = instance.getRunningTrackCameraCapabilities();
      const torchFeature = capabilities.torchFeature();
      if (!torchFeature.isSupported()) {
        setTorchSupported(false);
        return;
      }
      const nextValue = !torchOn;
      await torchFeature.apply(nextValue);
      if (mountedRef.current) {
        setTorchOn(nextValue);
      }
    } catch {
      // Torch may become unavailable dynamically on some devices.
      if (mountedRef.current) {
        setTorchSupported(false);
        setTorchOn(false);
      }
    }
  }, [torchOn, torchSupported]);

  // Lock body scroll and close on Escape
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [handleClose]);

  // Restart scanner when tab becomes visible again on mobile Safari/Chrome
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && phaseRef.current === "scanning") {
        runIdRef.current += 1;
        void stopActiveScanner();
      } else if (
        document.visibilityState === "visible" &&
        phaseRef.current === "scanning" &&
        !scannerRef.current &&
        !handledScanRef.current
      ) {
        setState({ phase: "starting" });
        setAttempt((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [stopActiveScanner]);

  // Start / teardown html5-qrcode strictly restricted to QR_CODE format
  useEffect(() => {
    mountedRef.current = true;
    const currentRunId = ++runIdRef.current;
    handledScanRef.current = false;

    const container = readerHostRef.current;
    let observer: MutationObserver | null = null;

    if (container && typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(() => {
        enforceInlineVideoAttributes(container);
      });
      observer.observe(container, { childList: true, subtree: true });
    }

    const start = async () => {
      if (
        typeof window === "undefined" ||
        !window.isSecureContext ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        if (mountedRef.current && currentRunId === runIdRef.current) {
          setState({ phase: "insecure_context" });
        }
        return;
      }

      // Ensure any prior camera stream is fully torn down before starting.
      await stopActiveScanner();
      if (!mountedRef.current || currentRunId !== runIdRef.current) {
        return;
      }

      try {
        const { Html5Qrcode: Html5QrcodeCtor, Html5QrcodeSupportedFormats } =
          await import("html5-qrcode");

        if (!mountedRef.current || currentRunId !== runIdRef.current) {
          return;
        }

        const hostEl = document.getElementById(READER_ELEMENT_ID);
        if (!hostEl) {
          return;
        }

        const scanner = new Html5QrcodeCtor(READER_ELEMENT_ID, {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        });
        scannerRef.current = scanner;

        const scanConfig = {
          fps: 24,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const target = Math.floor(minEdge * 0.72);
            const clamped = Math.max(50, Math.min(272, target));
            return { width: clamped, height: clamped };
          },
          disableFlip: false,
        };

        const handleDecoded = async (decodedText: string) => {
          if (handledScanRef.current || currentRunId !== runIdRef.current) {
            return;
          }
          handledScanRef.current = true;

          const token = extractQrToken(decodedText);
          if (token) {
            if (mountedRef.current) {
              setState({ phase: "detected" });
            }
            await stopActiveScanner();
            if (mountedRef.current && currentRunId === runIdRef.current) {
              onTokenScanned(token);
            }
          } else {
            await stopActiveScanner();
            if (mountedRef.current && currentRunId === runIdRef.current) {
              setState({ phase: "invalid_qr" });
            }
          }
        };

        try {
          await scanner.start(
            { facingMode: "environment" },
            scanConfig,
            (text) => {
              void handleDecoded(text);
            },
            () => {
              // Ignore per-frame decode misses.
            },
          );
        } catch (primaryError) {
          if (isPermissionDeniedError(primaryError)) {
            throw primaryError;
          }

          if (isConstraintError(primaryError) || isNoCameraError(primaryError)) {
            const cameras = await Html5QrcodeCtor.getCameras();
            if (!mountedRef.current || currentRunId !== runIdRef.current) {
              await teardownInstance(scanner, hostEl);
              return;
            }
            if (!cameras || cameras.length === 0) {
              throw primaryError;
            }

            const preferredCamera =
              cameras.find((cam) => /back|rear|environment/i.test(cam.label)) ??
              cameras[cameras.length - 1] ??
              cameras[0];

            if (!preferredCamera) {
              throw primaryError;
            }

            await scanner.start(
              preferredCamera.id,
              scanConfig,
              (text) => {
                void handleDecoded(text);
              },
              () => {
                // Ignore per-frame decode misses.
              },
            );
          } else {
            throw primaryError;
          }
        }

        // If the modal closed while camera initialization was resolving, shut down immediately.
        if (!mountedRef.current || currentRunId !== runIdRef.current) {
          scannerRef.current = null;
          await teardownInstance(scanner, readerHostRef.current);
          return;
        }

        enforceInlineVideoAttributes(readerHostRef.current);
        setState({ phase: "scanning" });

        // Check optional torch capability for dim environments.
        try {
          const capabilities = scanner.getRunningTrackCameraCapabilities();
          const torchFeature = capabilities.torchFeature();
          if (mountedRef.current && currentRunId === runIdRef.current) {
            setTorchSupported(Boolean(torchFeature.isSupported()));
          }
        } catch {
          // Torch capability not exposed on this browser/device.
        }
      } catch (error) {
        await stopActiveScanner();
        if (!mountedRef.current || currentRunId !== runIdRef.current) {
          return;
        }

        if (isPermissionDeniedError(error)) {
          setState({ phase: "permission_denied" });
        } else if (isNoCameraError(error)) {
          setState({ phase: "no_camera" });
        } else if (isCameraInUseError(error)) {
          setState({
            phase: "error",
            message:
              "Your camera appears to be in use by another app or browser tab. Please close it and try again.",
          });
        } else {
          setState({
            phase: "error",
            message:
              "We could not start the camera on this device. Please retry or scan the card using your phone's default camera app.",
          });
        }
      }
    };

    void start();

    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      observer?.disconnect();
      const active = scannerRef.current;
      scannerRef.current = null;
      void teardownInstance(active, container);
    };
  }, [attempt, onTokenScanned, stopActiveScanner]);

  const showLiveFeed = state.phase === "starting" || state.phase === "scanning";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mk-scanner-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071424]/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="mk-fade-up flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-white shadow-[0_28px_80px_-20px_rgba(7,20,36,0.65)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200/90 bg-[#0B1D33] px-4 py-3.5 text-white sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrScanIcon className="h-5 w-5 shrink-0 text-[#C9AB63]" />
            <div className="min-w-0">
              <h2
                id="mk-scanner-title"
                className="font-display text-sm sm:text-base font-bold leading-tight truncate"
              >
                Scan Student Card
              </h2>
              <p className="text-[11px] text-slate-300 leading-tight mt-0.5">
                Align the QR code inside the frame
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {torchSupported && state.phase === "scanning" && (
              <button
                type="button"
                onClick={handleToggleTorch}
                aria-label={torchOn ? "Turn off flashlight" : "Turn on flashlight"}
                className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                  torchOn
                    ? "border-[#C9AB63] bg-[#C9AB63]/20 text-[#F5E6BE]"
                    : "border-white/20 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <BoltIcon className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close scanner"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Camera Viewport */}
        <div className="relative aspect-[4/5] sm:aspect-square w-full overflow-hidden bg-[#071424]">
          <div
            id={READER_ELEMENT_ID}
            ref={readerHostRef}
            className={`h-full w-full ${showLiveFeed ? "block" : "hidden"}`}
          />

          {/* Starting overlay */}
          {state.phase === "starting" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#071424] px-6 text-center text-white">
              <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-emerald-400" />
              <p className="text-sm font-semibold">Starting camera…</p>
              <p className="text-xs text-slate-300">
                Allow camera access if your browser prompts you.
              </p>
            </div>
          )}

          {/* Subtle scanning overlay status pill */}
          {state.phase === "scanning" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#071424]/80 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm border border-white/15">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Scanning QR code…
              </div>
            </div>
          )}

          {/* Detected transition state */}
          {state.phase === "detected" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#071424] px-6 text-center text-white">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600/20 text-emerald-400 border border-emerald-500/40">
                <QrScanIcon className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold">Student card detected</p>
              <p className="text-xs text-slate-300">Opening verification record…</p>
            </div>
          )}

          {/* Unrecognized QR state */}
          {state.phase === "invalid_qr" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                <AlertTriangleIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B1D33]">
                Unrecognized QR Code
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                This QR code does not match an official student ID card format.
                Please scan the QR code printed on the card.
              </p>
              <button
                type="button"
                onClick={handleRestart}
                className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B1D33] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132B49]"
              >
                <RefreshIcon className="h-4 w-4" />
                <span>Scan Again</span>
              </button>
            </div>
          )}

          {/* Permission Denied */}
          {state.phase === "permission_denied" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 border border-red-200">
                <CameraOffIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B1D33]">
                Camera Permission Denied
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                Allow camera access in your browser settings to scan student ID
                cards, or scan the card directly using your phone&apos;s camera app.
              </p>
              <button
                type="button"
                onClick={handleRestart}
                className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B1D33] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132B49]"
              >
                <RefreshIcon className="h-4 w-4" />
                <span>Try Again</span>
              </button>
            </div>
          )}

          {/* No Camera */}
          {state.phase === "no_camera" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 border border-slate-200">
                <CameraOffIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B1D33]">
                No Camera Found
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                No camera was detected on this device. Open this portal on a phone
                or tablet with a rear camera to scan student ID cards.
              </p>
            </div>
          )}

          {/* Insecure HTTP Context */}
          {state.phase === "insecure_context" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                <AlertTriangleIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B1D33]">
                HTTPS Required for Camera
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                Browsers only allow camera scanning over a secure HTTPS connection.
                Please open the HTTPS version of this page and try again.
              </p>
            </div>
          )}

          {/* Generic camera error */}
          {state.phase === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 border border-red-200">
                <CameraOffIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B1D33]">
                Camera Unavailable
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                {state.message}
              </p>
              <button
                type="button"
                onClick={handleRestart}
                className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B1D33] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132B49]"
              >
                <RefreshIcon className="h-4 w-4" />
                <span>Try Again</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer action bar inside modal */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
          <p className="text-xs text-slate-500">
            Hold the card steady in good light
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex min-h-[40px] cursor-pointer items-center rounded-lg px-3.5 text-sm font-semibold text-[#0B1D33] transition-colors hover:bg-slate-200/70"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
