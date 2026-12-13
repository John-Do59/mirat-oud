/**
 * Shared safe redirect sanitization helper.
 * Prevents open-redirect bypasses including protocol-relative URLs (`//evil.com`),
 * backslash normalization (`/\evil.com`), and control characters.
 */
export function sanitizeNextPath(raw?: string | null, fallback = "/garde-robe"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\t]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
