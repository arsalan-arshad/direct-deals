import { describe, expect, it } from 'vitest';

import {
  HANDLE_PATTERN,
  RESERVED_HANDLES,
  isReservedHandle,
  normaliseHandle,
  validateHandle,
} from './handles';

describe('normaliseHandle', () => {
  it('trims and lowercases', () => {
    expect(normaliseHandle('  AlexSample ')).toBe('alexsample');
  });
});

describe('HANDLE_PATTERN', () => {
  it('accepts lowercase letters, digits, dots and underscores of length 2–30', () => {
    expect(HANDLE_PATTERN.test('ab')).toBe(true);
    expect(HANDLE_PATTERN.test('a'.repeat(30))).toBe(true);
    expect(HANDLE_PATTERN.test('alex.sample_01')).toBe(true);
  });

  it('rejects uppercase, hyphens, spaces and out-of-range lengths', () => {
    expect(HANDLE_PATTERN.test('Alex')).toBe(false);
    expect(HANDLE_PATTERN.test('alex-sample')).toBe(false);
    expect(HANDLE_PATTERN.test('a')).toBe(false);
    expect(HANDLE_PATTERN.test('a'.repeat(31))).toBe(false);
    expect(HANDLE_PATTERN.test('alex sample')).toBe(false);
  });
});

describe('isReservedHandle', () => {
  it('flags every reserved handle from the data model', () => {
    for (const handle of RESERVED_HANDLES) {
      expect(isReservedHandle(handle)).toBe(true);
      expect(isReservedHandle(handle.toUpperCase())).toBe(true);
    }
  });

  it('allows ordinary creator handles', () => {
    expect(isReservedHandle('alexsample')).toBe(false);
    expect(isReservedHandle('erinvholland')).toBe(false);
  });
});

describe('validateHandle', () => {
  it('returns normalised handle when valid', () => {
    expect(validateHandle('  Alex.Sample_1 ')).toEqual({
      ok: true,
      handle: 'alex.sample_1',
    });
  });

  it('rejects empty / too short / too long', () => {
    expect(validateHandle('')).toEqual({ ok: false, error: 'empty' });
    expect(validateHandle('   ')).toEqual({ ok: false, error: 'empty' });
    expect(validateHandle('a')).toEqual({ ok: false, error: 'too_short' });
    expect(validateHandle('a'.repeat(31))).toEqual({ ok: false, error: 'too_long' });
  });

  it('rejects invalid characters', () => {
    expect(validateHandle('alex-sample')).toEqual({ ok: false, error: 'invalid_chars' });
    expect(validateHandle('alex@me')).toEqual({ ok: false, error: 'invalid_chars' });
  });

  it('rejects reserved handles', () => {
    expect(validateHandle('API')).toEqual({ ok: false, error: 'reserved' });
    expect(validateHandle('dashboard')).toEqual({ ok: false, error: 'reserved' });
    expect(validateHandle('brief-status')).toEqual({ ok: false, error: 'reserved' });
    expect(validateHandle('gatekeeper')).toEqual({ ok: false, error: 'reserved' });
    expect(validateHandle('onboarding')).toEqual({ ok: false, error: 'reserved' });
  });
});
