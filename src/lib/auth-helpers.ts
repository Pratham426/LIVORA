/**
 * Environment-aware authentication and redirect helpers for LIVORA.
 */

function normalizeLoopbackHost(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    if (parsed.hostname === "0.0.0.0" || parsed.hostname === "::" || parsed.hostname === "[::]") {
      parsed.hostname = "localhost";
    }
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return urlStr.replace(/\/+$/, "");
  }
}

/**
 * Resolves the base site URL for authentication redirects across environments.
 * 1. Uses NEXT_PUBLIC_SITE_URL when explicitly configured.
 * 2. In browser environments, uses window.location.origin.
 * 3. Falls back to http://localhost:3000 only as the local development fallback.
 * Never returns 0.0.0.0 and automatically normalizes trailing slashes.
 */
export function getSiteUrl(): string {
  let siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();

  if (!siteUrl && typeof window !== "undefined" && window.location?.origin) {
    siteUrl = window.location.origin;
  }

  if (!siteUrl) {
    siteUrl = "http://localhost:3000";
  }

  return normalizeLoopbackHost(siteUrl);
}

/**
 * Resolves the safe browser-reachable origin for server-side Route Handler redirects
 * (e.g., /auth/callback and /auth/logout).
 * When Next.js dev server runs with `--hostname 0.0.0.0`, `new URL(request.url).origin`
 * evaluates to `http://0.0.0.0:3000`; this helper prefers the configured production
 * site URL first, then the request's Host / X-Forwarded-Host header, and never returns 0.0.0.0.
 */
export function getRequestOrigin(request: Request): string {
  const configuredSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (configuredSiteUrl) {
    return normalizeLoopbackHost(configuredSiteUrl);
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = request.headers.get("host")?.trim();
  const candidateHost = forwardedHost || hostHeader;

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  let fallbackProto = "http";
  try {
    fallbackProto = new URL(request.url).protocol.replace(":", "") || "http";
  } catch {
    fallbackProto = "http";
  }
  const proto = forwardedProto === "https" || forwardedProto === "http" ? forwardedProto : fallbackProto;

  if (candidateHost && /^[a-zA-Z0-9.\[\]:-]+$/.test(candidateHost)) {
    return normalizeLoopbackHost(`${proto}://${candidateHost}`);
  }

  try {
    return normalizeLoopbackHost(new URL(request.url).origin);
  } catch {
    return getSiteUrl();
  }
}

/**
 * Builds a normalized, absolute redirect URL for Supabase Auth flows (signup, forgot-password, etc.)
 * Ensures paths are joined correctly without double slashes.
 */
export function getAuthRedirectUrl(path: string = "/auth/callback"): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

/**
 * Validates and sanitizes a redirect path (e.g., from ?next= query parameter).
 * Strictly allows only safe relative paths, preventing open redirects, protocol-relative URLs (//evil.com),
 * backslash tricks (/\evil.com), or external protocols.
 */
export function sanitizeRedirectPath(
  path: string | null | undefined,
  fallback: string = "/dashboard"
): string {
  if (!path || typeof path !== "string") {
    return fallback;
  }

  const trimmed = path.trim();

  // Must begin with a single slash, not followed by / or \
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  // Reject control characters (ASCII 0-31 and 127)
  if (/[\x00-\x1F\x7F]/.test(trimmed)) {
    return fallback;
  }

  try {
    const dummyOrigin = "http://localhost";
    const parsed = new URL(trimmed, dummyOrigin);

    // Verify the origin didn't shift to an external host
    if (parsed.origin !== dummyOrigin) {
      return fallback;
    }

    // Return the safe relative path with search params and hash preserved
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
