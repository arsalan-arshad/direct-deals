/**
 * SSRF-safe brand website reachability + parked-page heuristics
 * (docs/GATEKEEPER_SCREENING.md §4).
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import type { CheckResult } from '../types';

const MAX_BODY_BYTES = 1_048_576; // 1 MB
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
  if (a === 169 && b === 254) return true;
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

async function assertPublicHostname(hostname: string): Promise<void> {
  const literal = isIP(hostname);
  if (literal === 4 || literal === 6) {
    if (isBlockedIp(hostname)) {
      throw new Error('blocked_ip');
    }
    return;
  }

  const records = await lookup(hostname, { all: true, verbatim: true });
  if (records.length === 0) throw new Error('dns_empty');
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error('blocked_ip');
    }
  }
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

/**
 * Fetch brand website with SSRF guards. Never follows to private IPs after redirect
 * beyond what undici/fetch resolves; we pre-check the initial host.
 */
export async function checkWebsite(
  url: string,
  options: {
    timeoutMs: number;
    fetchImpl?: typeof fetch;
  },
): Promise<WebsiteCheckResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { reachable: 'fail', parked: 'unknown' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { reachable: 'fail', parked: 'unknown' };
  }

  try {
    await assertPublicHostname(parsed.hostname);
  } catch {
    // DNS failure / blocked → fail reachable; parked unknown
    return { reachable: 'fail', parked: 'unknown' };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const response = await fetchImpl(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });

    if (response.status >= 500) {
      return { reachable: 'fail', parked: 'unknown' };
    }
    if (response.status >= 400) {
      // 401/403 often mean the site exists but blocks bots → warn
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
