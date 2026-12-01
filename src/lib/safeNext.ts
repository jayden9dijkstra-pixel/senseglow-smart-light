/**
 * Bestemming na inloggen: alleen paden op het eigen domein.
 * Weigert absolute URL's, protocol-relatieve paden (//), backslashes en stuurtekens,
 * omdat browsers `/\evil.com` en `/%09/evil.com` als ander domein kunnen lezen.
 */
export function safeNext(raw: string | null, origin = "https://www.senseglow.shop"): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return "/";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return "/";
  }
  if (decoded.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(decoded)) return "/";
  try {
    const url = new URL(raw, origin);
    if (url.origin !== new URL(origin).origin) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
