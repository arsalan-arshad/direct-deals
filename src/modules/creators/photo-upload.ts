/**
 * Cloudflare R2 (S3-compatible) signed upload for creator profile photos.
 * Domain module: no Next.js imports. Paste-URL fallback remains when R2 unset.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { z } from 'zod';

import { eq } from 'drizzle-orm';

import { creators } from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';

import { canEditCreatorPage } from './edit-permissions';
import { loadAgencyCanEditForUser } from './get-editor';
import type { CreatorsDb } from './load-page-source';

export const PHOTO_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_UPLOAD_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type PhotoUploadContentType =
  (typeof PHOTO_UPLOAD_CONTENT_TYPES)[number];

export const photoUploadRequestSchema = z.object({
  contentType: z.enum(PHOTO_UPLOAD_CONTENT_TYPES),
  contentLength: z
    .number()
    .int()
    .positive()
    .max(PHOTO_UPLOAD_MAX_BYTES),
});

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
};

export function isR2Configured(config: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
}): boolean {
  return (
    config.accountId.trim().length > 0 &&
    config.accessKeyId.trim().length > 0 &&
    config.secretAccessKey.trim().length > 0 &&
    config.bucket.trim().length > 0 &&
    config.publicBaseUrl.trim().length > 0
  );
}

function extensionFor(contentType: PhotoUploadContentType): string {
  switch (contentType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
  }
}

export function buildPhotoObjectKey(
  creatorId: string,
  contentType: PhotoUploadContentType,
  now = new Date(),
): string {
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  return `creators/${creatorId}/photo-${stamp}.${extensionFor(contentType)}`;
}

export function publicUrlForKey(
  publicBaseUrl: string,
  objectKey: string,
): string {
  const base = publicBaseUrl.replace(/\/$/, '');
  return `${base}/${objectKey}`;
}

export type CreatePhotoUploadResult =
  | {
      ok: true;
      uploadUrl: string;
      publicUrl: string;
      objectKey: string;
      headers: { 'Content-Type': string };
      expiresInSeconds: number;
    }
  | {
      ok: false;
      code:
        | 'not_configured'
        | 'forbidden'
        | 'not_found'
        | 'validation_error';
      message: string;
    };

/**
 * Authorise editor + mint a short-lived PUT URL for R2.
 * Does not upload bytes; the browser PUTs directly to R2.
 */
export async function createCreatorPhotoUploadUrl(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  contentType: PhotoUploadContentType;
  contentLength: number;
  r2: R2Config;
  /** Injected for tests. */
  getSignedPutUrl?: (args: {
    client: S3Client;
    bucket: string;
    key: string;
    contentType: string;
    expiresIn: number;
  }) => Promise<string>;
  now?: Date;
}): Promise<CreatePhotoUploadResult> {
  if (!isR2Configured(input.r2)) {
    return {
      ok: false,
      code: 'not_configured',
      message: 'Photo upload storage is not configured.',
    };
  }

  if (
    input.contentLength <= 0 ||
    input.contentLength > PHOTO_UPLOAD_MAX_BYTES
  ) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Photo must be between 1 byte and 2 MB.',
    };
  }

  if (
    !(PHOTO_UPLOAD_CONTENT_TYPES as readonly string[]).includes(
      input.contentType,
    )
  ) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Photo must be JPEG, PNG, or WebP.',
    };
  }

  const exists = await input.db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.id, input.creatorId))
    .limit(1);
  if (!exists[0]) {
    return { ok: false, code: 'not_found', message: 'Creator not found.' };
  }

  const agencyCanEdit = await loadAgencyCanEditForUser(
    input.db,
    input.roles,
    input.creatorId,
  );
  const capability = canEditCreatorPage({
    roles: input.roles,
    creatorId: input.creatorId,
    agencyCanEdit,
  });
  if (!capability.allowed) {
    return {
      ok: false,
      code: 'forbidden',
      message: capability.blockedReason ?? 'You cannot edit this page.',
    };
  }

  const objectKey = buildPhotoObjectKey(
    input.creatorId,
    input.contentType,
    input.now ?? new Date(),
  );
  const expiresInSeconds = 60;

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${input.r2.accountId.trim()}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: input.r2.accessKeyId.trim(),
      secretAccessKey: input.r2.secretAccessKey.trim(),
    },
  });

  const command = new PutObjectCommand({
    Bucket: input.r2.bucket.trim(),
    Key: objectKey,
    ContentType: input.contentType,
    ContentLength: input.contentLength,
  });

  const uploadUrl = input.getSignedPutUrl
    ? await input.getSignedPutUrl({
        client,
        bucket: input.r2.bucket.trim(),
        key: objectKey,
        contentType: input.contentType,
        expiresIn: expiresInSeconds,
      })
    : await getSignedUrl(client, command, { expiresIn: expiresInSeconds });

  return {
    ok: true,
    uploadUrl,
    publicUrl: publicUrlForKey(input.r2.publicBaseUrl, objectKey),
    objectKey,
    headers: { 'Content-Type': input.contentType },
    expiresInSeconds,
  };
}
