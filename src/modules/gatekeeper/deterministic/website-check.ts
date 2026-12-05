/**
 * SSRF-safe brand website reachability + parked-page heuristics
 * (docs/GATEKEEPER_SCREENING.md §4).
 *
 * Does not auto-follow redirects. Manually follows ≤3 hops, re-resolves DNS
 * and blocks private/loopback/link-local/metadata IPs every hop, pins the
 * resolved IP for the fetch when possible.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import type { CheckResult } from '../types';

const MAX_BODY_BYTES = 1_048_576; // 1 MB
const MAX_REDIRECTS = 3;
const USER_AGENT = 'DirectDealsBot/1.0 (+https://deals.arsalandev.studio)';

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

function rewriteUrlToPinnedIp(url: URL, ip: string): { href: string; hostHeader: string } {
  const pinned = new URL(url.toString());
  const hostHeader = url.host; // includes port when present
  pinned.hostname = ip;
  return { href: pinned.toString(), hostHeader };
}

/**
 * Fetch brand website with SSRF guards. Manual redirect following (≤3),
 * re-check + pin IP every hop. Never uses fetch auto-redirect.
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
    return { reachable: 'fail', parked: 'unknown' };
  }

  if (current.protocol !== 'http:' && current.protocol !== 'https:') {
    return { reachable: 'fail', parked: 'unknown' };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const deadline = Date.now() + options.timeoutMs;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      return { reachable: 'warn', parked: 'unknown' };
    }

    let pinnedIp: string;
    try {
      pinnedIp = await resolvePublicIp(current.hostname);
    } catch {
      return { reachable: 'fail', parked: 'unknown' };
    }

    const { href, hostHeader } = rewriteUrlToPinnedIp(current, pinnedIp);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);

    try {
      const response = await fetchImpl(href, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          Host: hostHeader,
        },
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          return { reachable: 'fail', parked: 'unknown' };
        }
        let next: URL;
        try {
          next = new URL(location, current);
        } catch {
          return { reachable: 'fail', parked: 'unknown' };
        }
        if (next.protocol !== 'http:' && next.protocol !== 'https:') {
          return { reachable: 'fail', parked: 'unknown' };
        }
        current = next;
        continue;
      }

      if (response.status >= 500) {
        return { reachable: 'fail', parked: 'unknown' };
      }
      if (response.status >= 400) {
        if (response.status === 401 || response.status === 403 || response.status === 429) {
          return { reachable: 'warn', parked: 'unknown' };
        }
        return { reachable: 'fail', parked: 'unknown' };
      }

      const body = await readLimitedBody(response, MAX_BODY_BYTES);
      const title = extractTitle(body);
      return {
        reachable: 'pass',
        parked: detectParked(body.slice(0, 50_000), title),
      };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError' || name === 'TimeoutError') {
        return { reachable: 'warn', parked: 'unknown' };
      }
      return { reachable: 'fail', parked: 'unknown' };
    } finally {
      clearTimeout(timer);
    }
  }

  return { reachable: 'fail', parked: 'unknown' };
}
