import { describe, expect, it, vi } from 'vitest';

import {
  buildPhotoObjectKey,
  createCreatorPhotoUploadUrl,
  isR2Configured,
  photoUploadRequestSchema,
  publicUrlForKey,
} from './photo-upload';

describe('photo-upload helpers', () => {
  it('validates content type and size', () => {
    expect(
      photoUploadRequestSchema.safeParse({
        contentType: 'image/jpeg',
        contentLength: 1000,
      }).success,
    ).toBe(true);
    expect(
      photoUploadRequestSchema.safeParse({
        contentType: 'image/gif',
        contentLength: 1000,
      }).success,
    ).toBe(false);
    expect(
      photoUploadRequestSchema.safeParse({
        contentType: 'image/png',
        contentLength: 3 * 1024 * 1024,
      }).success,
    ).toBe(false);
  });

  it('builds object keys and public URLs', () => {
    const key = buildPhotoObjectKey(
      '11111111-1111-1111-1111-111111111111',
      'image/webp',
      new Date('2026-12-08T00:00:00.000Z'),
    );
    expect(key).toMatch(
      /^creators\/11111111-1111-1111-1111-111111111111\/photo-.*\.webp$/,
    );
    expect(publicUrlForKey('https://cdn.example', key)).toBe(
      `https://cdn.example/${key}`,
    );
  });

  it('detects incomplete R2 config', () => {
    expect(
      isR2Configured({
        accountId: '',
        accessKeyId: 'a',
        secretAccessKey: 'b',
        bucket: 'c',
        publicBaseUrl: 'https://cdn.example',
      }),
    ).toBe(false);
  });

  it('returns not_configured without calling S3 when R2 empty', async () => {
    const result = await createCreatorPhotoUploadUrl({
      db: { select: vi.fn() } as never,
      roles: {
        productUserId: 'u1',
        email: 'a@example.com',
        name: null,
        isPlatformAdmin: true,
        ownedCreatorIds: [],
        agencyMemberships: [],
        agencyCreatorIds: [],
      },
      creatorId: '11111111-1111-1111-1111-111111111111',
      contentType: 'image/jpeg',
      contentLength: 100,
      r2: {
        accountId: '',
        accessKeyId: '',
        secretAccessKey: '',
        bucket: '',
        publicBaseUrl: '',
      },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('not_configured');
  });

  it('mints signed URL when authorised and R2 configured', async () => {
    const selectLimit = vi.fn().mockResolvedValue([{ id: 'c1' }]);
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: selectLimit,
          })),
        })),
      })),
    };
    const getSignedPutUrl = vi.fn(async () => 'https://r2.example/signed');
    const result = await createCreatorPhotoUploadUrl({
      db: db as never,
      roles: {
        productUserId: 'u1',
        email: 'owner@example.com',
        name: 'Owner',
        isPlatformAdmin: false,
        ownedCreatorIds: ['c1'],
        agencyMemberships: [],
        agencyCreatorIds: [],
      },
      creatorId: 'c1',
      contentType: 'image/png',
      contentLength: 2048,
      r2: {
        accountId: 'acct',
        accessKeyId: 'key',
        secretAccessKey: 'secret',
        bucket: 'bucket',
        publicBaseUrl: 'https://cdn.example',
      },
      getSignedPutUrl,
      now: new Date('2026-12-08T12:00:00.000Z'),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.uploadUrl).toBe('https://r2.example/signed');
      expect(result.publicUrl).toMatch(/^https:\/\/cdn\.example\/creators\/c1\//);
      expect(result.headers['Content-Type']).toBe('image/png');
    }
    expect(getSignedPutUrl).toHaveBeenCalled();
  });
});
