/**
 * Client IP for rate-limit hashing only. Never log the raw value.
 *
 * Trust order (do not trust client-spoofable X-Forwarded-For alone):
 * 1. CF-Connecting-IP (Cloudflare / Railway edge when present)
 * 2. Last hop of X-Forwarded-For (rightmost = closest to our proxy)
 * 3. X-Real-IP
 */

export function getRequestIp(request: Request): string | null {
  const cf = request.headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    // Rightmost hop is added by the trusted edge; leftmost is client-controlled.
    const last = parts[parts.length - 1];
    if (last) return last;
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return null;
}
