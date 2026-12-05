import { describe, expect, it } from 'vitest';

import { isBlockedIp } from './website-check';

describe('website-check SSRF helpers', () => {
  it('blocks private and loopback IPv4', () => {
    expect(isBlockedIp('127.0.0.1')).toBe(true);
    expect(isBlockedIp('10.0.0.5')).toBe(true);
    expect(isBlockedIp('192.168.1.1')).toBe(true);
    expect(isBlockedIp('172.16.0.1')).toBe(true);
    expect(isBlockedIp('169.254.1.1')).toBe(true);
  });

  it('allows public IPv4', () => {
    expect(isBlockedIp('8.8.8.8')).toBe(false);
    expect(isBlockedIp('1.1.1.1')).toBe(false);
  });

  it('blocks loopback IPv6', () => {
    expect(isBlockedIp('::1')).toBe(true);
  });
});
