/**
 * Только http(s) для внешних ссылок в админке (pageUrl из гостевого чата).
 * `javascript:`, data:, //evil — отбрасываются.
 */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const t = raw?.trim() ?? '';
  if (!t) return null;
  try {
    const u = new URL(t);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href;
  } catch {
    return null;
  }
}
