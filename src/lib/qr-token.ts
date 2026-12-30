const SPR_ID_PREFIX = "SPR:ID:";
const QR_URL_REGEX = /\/qr\/([a-zA-Z0-9_-]+)/;
const QR_URL_SEGMENT_REGEX = /\/qr\/([^/?#]+)(?:\/)?(?:[?#]|$)/;
const QR_TOKEN_REGEX = /^[a-zA-Z0-9_-]{12,128}$/;

export function isValidQrToken(value: string): boolean {
  return QR_TOKEN_REGEX.test(value);
}

export function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Extracts and validates a student verification token from either:
 * 1. Legacy printed card format: "SPR:ID:<token>"
 * 2. URL format containing "/qr/<token>"
 * 3. Raw trimmed token string
 *
 * Returns the validated token matching /^[a-zA-Z0-9_-]{12,128}$/ or null.
 */
export function extractQrToken(raw: string): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  // 1. Legacy plain-text card format: "SPR:ID:<token>"
  if (trimmed.startsWith(SPR_ID_PREFIX)) {
    const candidate = trimmed.slice(SPR_ID_PREFIX.length).trim();
    return isValidQrToken(candidate) ? candidate : null;
  }

  // 2. URL containing "/qr/<token>"
  if (trimmed.includes("/qr/")) {
    let targetForMatch = trimmed;

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      targetForMatch = parsed.pathname;
    } catch {
      // Allow scheme-less URLs such as "verify.example.com/qr/<token>"
    }

    const fullSegmentMatch = targetForMatch.match(QR_URL_SEGMENT_REGEX);
    const tokenMatch = targetForMatch.match(QR_URL_REGEX);

    if (!tokenMatch || !tokenMatch[1]) {
      return null;
    }

    // Ensure the token segment itself has no extra invalid characters.
    if (fullSegmentMatch && fullSegmentMatch[1] !== tokenMatch[1]) {
      return null;
    }

    const candidate = tokenMatch[1].trim();
    return isValidQrToken(candidate) ? candidate : null;
  }

  // 3. Raw token fallback
  return isValidQrToken(trimmed) ? trimmed : null;
}

/**
 * Extracts a validated token from a Next.js dynamic route parameter,
 * tolerating URL-encoded values (including "SPR%3AID%3A...").
 */
export function extractRouteToken(rawParam: string | string[] | undefined): string | null {
  if (!rawParam) {
    return null;
  }

  const value = Array.isArray(rawParam) ? rawParam[0] : rawParam;
  if (!value) {
    return null;
  }

  const decoded = safeDecodeURIComponent(value);
  return extractQrToken(decoded) ?? extractQrToken(value);
}

export function buildVerificationPath(token: string): string {
  return `/qr/${encodeURIComponent(token)}`;
}
