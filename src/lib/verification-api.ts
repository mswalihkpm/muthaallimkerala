const DEFAULT_API_BASE_URL = "https://msoerate.vercel.app";
const REQUEST_TIMEOUT_MS = 12_000;

export interface VerifiedStudent {
  fullName: string;
  photoUrl: string | null;
  sprStudentId: string | null;
  className: string | null;
  division: string | null;
  academicYear: string | null;
  schoolName: string | null;
  place: string | null;
  district: string | null;
  location: string | null;
}

export interface VerificationSuccessPayload {
  verified: boolean;
  verificationStatus: string;
  institution: string;
  student: VerifiedStudent;
}

export type VerificationResult =
  | {
      kind: "success";
      status: 200;
      data: VerificationSuccessPayload;
      checkedAt: string;
    }
  | {
      kind: "invalid";
      status: 400;
      message: string;
      checkedAt: string;
    }
  | {
      kind: "inactive";
      status: 403;
      verificationStatus: string;
      message: string;
      checkedAt: string;
    }
  | {
      kind: "not_found";
      status: 404;
      message: string;
      checkedAt: string;
    }
  | {
      kind: "revoked";
      status: 410;
      verificationStatus: string;
      message: string;
      checkedAt: string;
    }
  | {
      kind: "rate_limited";
      status: 429;
      message: string;
      checkedAt: string;
    }
  | {
      kind: "server_error";
      status: number;
      message: string;
      checkedAt: string;
    }
  | {
      kind: "network_error";
      message: string;
      checkedAt: string;
    };

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SPR_API_BASE_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, "");
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizePhotoUrl(value: unknown): string | null {
  const raw = asNonEmptyString(value);
  if (!raw) {
    return null;
  }

  // Allow relative single-slash paths or http(s) URLs only.
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return `${getApiBaseUrl()}${raw}`;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (isRecord(body)) {
    const msg =
      asNonEmptyString(body.message) ??
      asNonEmptyString(body.error) ??
      asNonEmptyString(body.detail);
    if (msg) {
      return msg;
    }
  }
  return fallback;
}

function extractStatusLabel(body: unknown, fallback: string): string {
  if (isRecord(body)) {
    const label = asNonEmptyString(body.verificationStatus);
    if (label) {
      return label;
    }
  }
  return fallback;
}

function parseSuccessPayload(body: unknown): VerificationSuccessPayload | null {
  if (!isRecord(body) || !isRecord(body.student)) {
    return null;
  }

  const rawStudent = body.student;
  const fullName = asNonEmptyString(rawStudent.fullName);
  if (!fullName) {
    return null;
  }

  // Strictly pick ONLY the documented display fields.
  const student: VerifiedStudent = {
    fullName,
    photoUrl: sanitizePhotoUrl(rawStudent.photoUrl),
    sprStudentId: asNonEmptyString(rawStudent.sprStudentId),
    className: asNonEmptyString(rawStudent.className),
    division: asNonEmptyString(rawStudent.division),
    academicYear: asNonEmptyString(rawStudent.academicYear),
    schoolName: asNonEmptyString(rawStudent.schoolName),
    place: asNonEmptyString(rawStudent.place),
    district: asNonEmptyString(rawStudent.district),
    location: asNonEmptyString(rawStudent.location),
  };

  return {
    verified: body.verified === true,
    verificationStatus: asNonEmptyString(body.verificationStatus) ?? (body.verified === true ? "ACTIVE" : "UNVERIFIED"),
    institution: asNonEmptyString(body.institution) ?? "Ma'din School of Excellence",
    student,
  };
}

export function formatClassDivision(
  className: string | null,
  division: string | null,
): string | null {
  const parts: string[] = [];

  if (className) {
    const normalized = /^class\b/i.test(className) ? className : `Class ${className}`;
    parts.push(normalized);
  }

  if (division) {
    const normalized = /^(div|division)\b/i.test(division)
      ? division
      : `Division ${division}`;
    parts.push(normalized);
  }

  return parts.length > 0 ? parts.join(" • ") : null;
}

export function formatPlaceDistrict(
  location: string | null,
  place: string | null,
  district: string | null,
): string | null {
  if (location) {
    return location;
  }

  if (place && district) {
    if (place.toLowerCase() === district.toLowerCase()) {
      return place;
    }
    return `${place}, ${district}`;
  }

  return place ?? district ?? null;
}

export function getStudentInitials(fullName: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);

  if (words.length === 0) {
    return "MK";
  }

  const first = words[0]?.[0] ?? "";
  if (words.length === 1) {
    return first.toUpperCase();
  }

  const last = words[words.length - 1]?.[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export function formatVerificationStatusLabel(status: string): string {
  return status
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export async function fetchVerification(
  token: string,
  options?: { signal?: AbortSignal },
): Promise<VerificationResult> {
  const endpoint = `${getApiBaseUrl()}/api/public/qr/${encodeURIComponent(token)}`;
  const timeoutController = new AbortController();
  let didTimeout = false;

  const timeoutId = setTimeout(() => {
    didTimeout = true;
    timeoutController.abort();
  }, REQUEST_TIMEOUT_MS);

  const forwardAbort = () => timeoutController.abort();
  if (options?.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Aborted", "AbortError");
    }
    options.signal.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal: timeoutController.signal,
    });

    const checkedAt = new Date().toISOString();
    let body: unknown = null;

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        body = await response.json();
      } catch {
        body = null;
      }
    } else {
      try {
        const text = await response.text();
        if (text.trim().startsWith("{")) {
          body = JSON.parse(text);
        }
      } catch {
        body = null;
      }
    }

    if (response.status === 200) {
      const parsed = parseSuccessPayload(body);
      if (!parsed) {
        return {
          kind: "server_error",
          status: 502,
          message: "The verification service returned an unexpected response.",
          checkedAt,
        };
      }
      return {
        kind: "success",
        status: 200,
        data: parsed,
        checkedAt,
      };
    }

    if (response.status === 400) {
      return {
        kind: "invalid",
        status: 400,
        message: extractErrorMessage(
          body,
          "This QR verification code is invalid or malformed.",
        ),
        checkedAt,
      };
    }

    if (response.status === 403) {
      return {
        kind: "inactive",
        status: 403,
        verificationStatus: extractStatusLabel(body, "INACTIVE"),
        message: extractErrorMessage(
          body,
          "This student ID card is currently inactive and cannot be verified.",
        ),
        checkedAt,
      };
    }

    if (response.status === 404) {
      return {
        kind: "not_found",
        status: 404,
        message: extractErrorMessage(
          body,
          "No matching student record was found for this QR code.",
        ),
        checkedAt,
      };
    }

    if (response.status === 410) {
      return {
        kind: "revoked",
        status: 410,
        verificationStatus: extractStatusLabel(body, "REVOKED"),
        message: extractErrorMessage(
          body,
          "This student ID card has been revoked by the institution and is no longer valid.",
        ),
        checkedAt,
      };
    }

    if (response.status === 429) {
      return {
        kind: "rate_limited",
        status: 429,
        message: extractErrorMessage(
          body,
          "Too many verification requests were made from this connection. Please wait a minute and try again.",
        ),
        checkedAt,
      };
    }

    return {
      kind: "server_error",
      status: response.status,
      message: extractErrorMessage(
        body,
        "The verification service is temporarily unavailable. Please try again in a moment.",
      ),
      checkedAt,
    };
  } catch (error) {
    // Re-throw caller-initiated aborts so unmounted effects exit silently.
    if (error instanceof DOMException && error.name === "AbortError" && !didTimeout) {
      throw error;
    }

    const checkedAt = new Date().toISOString();
    if (didTimeout) {
      return {
        kind: "network_error",
        message: "The verification request timed out. Please check your internet connection and try again.",
        checkedAt,
      };
    }

    return {
      kind: "network_error",
      message: "Unable to connect to the verification service. Please check your internet connection and try again.",
      checkedAt,
    };
  } finally {
    clearTimeout(timeoutId);
    if (options?.signal) {
      options.signal.removeEventListener("abort", forwardAbort);
    }
  }
}
