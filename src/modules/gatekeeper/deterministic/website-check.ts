/**
 * SSRF-safe brand website reachability + parked-page heuristics
 * (docs/GATEKEEPER_SCREENING.md §4).
 *
 * Pre-resolves DNS and blocks private/loopback/link-local/metadata IPs every
 * hop, then fetches the original hostname (TLS/SNI works). Manual redirect
 * following (≤3). HEAD first, then GET for body/parked signals.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import type { CheckResult } from '../types';

const MAX_BODY_BYTES = 1_048_576; // 1 MB
const MAX_REDIRECTS = 3;
/** Browser-like UA — many CDNs block custom bot agents. */
const USER_AGENT =
  'Mozilla/5.0 (compatible; DirectDealsBot/1.1; +https://deals.arsalandev.studio) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const PARKED_SIGNALS = [
  'parked',
  'domain is for sale',
  'this domain is for sale',
  'buy this domain',
  'domain parking',
  'godaddy parking',
  'sedo parking',
  'hugedomains',
  'dan.com',
  'afternic',
  'is expired',
  'renew this domain',
];

/** Cloud metadata / link-local hostnames. */
const BLOCKED_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata',
  'kubernetes.default',
  'kubernetes.default.svc',
]);

export type WebsiteCheckResult = {
  reachable: CheckResult;
  parked: CheckResult;
  /** Safe machine reason for logs (no HTML body). */
  reason?: string;
};

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts as [number, number, number, number];
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true; // link-local / AWS metadata 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalised = ip.toLowerCase();
  if (normalised === '::1') return true;
  if (normalised.startsWith('fc') || normalised.startsWith('fd')) return true; // ULA
  if (normalised.startsWith('fe80')) return true; // link-local
  if (normalised.startsWith('::ffff:')) {
    const v4 = normalised.slice('::ffff:'.length);
    if (isIP(v4) === 4) return isPrivateIpv4(v4);
  }
  return false;
}

export function isBlockedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

export async function resolvePublicIp(hostname: string): Promise<string> {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (BLOCKED_HOSTNAMES.has(host)) {
    throw new Error('blocked_hostname');
  }

  const literal = isIP(hostname);
  if (literal === 4 || literal === 6) {
    if (isBlockedIp(hostname)) {
      throw new Error('blocked_ip');
    }
    return hostname;
  }

  const records = await lookup(hostname, { all: true, verbatim: true });
  if (records.length === 0) throw new Error('dns_empty');
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error('blocked_ip');
    }
  }
  // Prefer IPv4 for fetch pinning simplicity.
  const v4 = records.find((r) => r.family === 4);
  return (v4 ?? records[0]!).address;
}

function detectParked(htmlSnippet: string, title: string): CheckResult {
  const haystack = `${title}\n${htmlSnippet}`.toLowerCase();
  for (const signal of PARKED_SIGNALS) {
    if (haystack.includes(signal)) return 'warn';
  }
  return 'pass';
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match?.[1]?.trim() ?? '';
}

async function readLimitedBody(
  response: Response,
  maxBytes: number,
): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    return text.slice(0, maxBytes);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      chunks.push(value.slice(0, Math.max(0, maxBytes - (total - value.byteLength))));
      try {
        await reader.cancel();
      } catch {
        // ignore
      }
      break;
    }
    chunks.push(value);
  }
  const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return merged.toString('utf8');
}

function logWebsiteCheck(event: string, meta: Record<string, unknown>): void {
  console.info('[gatekeeper:website]', event, meta);
}

function failResult(reason: string): WebsiteCheckResult {
  logWebsiteCheck('unreachable', { reason });
  return { reachable: 'fail', parked: 'unknown', reason };
}

function warnResult(reason: string): WebsiteCheckResult {
  logWebsiteCheck('warn', { reason });
  return { reachable: 'warn', parked: 'unknown', reason };
}

async function fetchHop(
  fetchImpl: typeof fetch,
  url: URL,
  method: 'HEAD' | 'GET',
  remainingMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remainingMs);
  try {
    return await fetchImpl(url.toString(), {
      method,
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch brand website with SSRF guards. Manual redirect following (≤3),
 * re-check DNS every hop. Uses hostname URL (not IP pin) so HTTPS/SNI works.
 */
export async function checkWebsite(
  url: string,
  options: {
    timeoutMs: number;
    fetchImpl?: typeof fetch;
  },
): Promise<WebsiteCheckResult> {
  let current: URL;
  try {
    current = new URL(url);
  } catch {
    return failResult('invalid_url');
  }

  if (current.protocol !== 'http:' && current.protocol !== 'https:') {
    return failResult('blocked_scheme');
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const deadline = Date.now() + options.timeoutMs;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      return warnResult('timeout');
    }

    try {
      await resolvePublicIp(current.hostname);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'dns_error';
      return failResult(code);
    }

    let response: Response;
    let usedGet = false;
    try {
      // HEAD first (cheap reachability); fall back to GET when HEAD is refused
      // or returns a hard 4xx that many CDNs reserve for HEAD-only.
      response = await fetchHop(fetchImpl, current, 'HEAD', remaining);
      const headNeedsGet =
        response.status === 405 ||
        response.status === 501 ||
        response.status === 400 ||
        response.status === 404 ||
        response.status === 403;
      if (headNeedsGet && ![301, 302, 303, 307, 308].includes(response.status)) {
        const remainingAfterHead = deadline - Date.now();
        if (remainingAfterHead <= 0) return warnResult('timeout');
        response = await fetchHop(fetchImpl, current, 'GET', remainingAfterHead);
        usedGet = true;
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError' || name === 'TimeoutError') {
        return warnResult('timeout');
      }
      const message = err instanceof Error ? err.message.slice(0, 80) : 'network_error';
      return failResult(`network:${message}`);
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        // Redirect without a usable next hop — treat as reachable if 3xx itself
        // (CDN soft-landing) but we cannot verify the destination.
        if (!location) {
          return {
            reachable: 'pass',
            parked: 'unknown',
            reason: `http_${response.status}_no_location`,
          };
        }
        return failResult('redirect_limit');
      }
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        return failResult('redirect_invalid');
      }
      if (next.protocol !== 'http:' && next.protocol !== 'https:') {
        return failResult('redirect_blocked_scheme');
      }
      current = next;
      continue;
    }

    if (response.status >= 500) {
      return failResult(`http_${response.status}`);
    }
    if (response.status >= 400) {
      if (
        response.status === 401 ||
        response.status === 403 ||
        response.status === 429
      ) {
        return warnResult(`http_${response.status}`);
      }
      return failResult(`http_${response.status}`);
    }

    // 2xx — reachable. Prefer existing GET body; otherwise fetch GET for parked.
    if (response.status >= 200 && response.status < 300) {
      let body = '';
      try {
        if (usedGet) {
          body = await readLimitedBody(response, MAX_BODY_BYTES);
        } else {
          const remainingForGet = deadline - Date.now();
          if (remainingForGet > 0) {
            const getRes = await fetchHop(fetchImpl, current, 'GET', remainingForGet);
            if (getRes.status >= 200 && getRes.status < 300) {
              body = await readLimitedBody(getRes, MAX_BODY_BYTES);
            }
          }
        }
      } catch {
        // Reachability already confirmed via 2xx; parked stays unknown.
      }
      const title = extractTitle(body);
      const parked = body
        ? detectParked(body.slice(0, 50_000), title)
        : ('unknown' as CheckResult);
      logWebsiteCheck('reachable', {
        reason: `http_${response.status}`,
        parked,
        host: current.hostname,
      });
      return {
        reachable: 'pass',
        parked,
        reason: `http_${response.status}`,
      };
    }

    return failResult(`http_${response.status}`);
  }

  return failResult('redirect_limit');
}
