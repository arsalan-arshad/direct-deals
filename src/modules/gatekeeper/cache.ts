/**
 * Simple in-memory 24h cache for identical screening inputs.
 */
import { createHash } from 'node:crypto';

import type { ScreeningOutcome } from './types';

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

type Entry = { value: ScreeningOutcome; expiresAt: number };

export function hashScreeningCacheKey(
  userMessageJson: string,
  promptVersion: string,
): string {
  return createHash('sha256')
    .update(promptVersion, 'utf8')
    .update('\0', 'utf8')
    .update(userMessageJson, 'utf8')
    .digest('hex');
}

export function createMemoryScreeningCache(ttlMs = DEFAULT_TTL_MS): {
  get: (key: string) => ScreeningOutcome | undefined;
  set: (key: string, value: ScreeningOutcome) => void;
} {
  const store = new Map<string, Entry>();

  return {
    get(key) {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (Date.now() > entry.expiresAt) {
        store.delete(key);
        return undefined;
      }
      return entry.value;
    },
    set(key, value) {
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
  };
}
