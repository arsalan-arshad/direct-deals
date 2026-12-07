/**
 * Mint an Auth.js JWT session cookie for Playwright when AUTH_SECRET + DATABASE_URL
 * are available. Uses fictional seed user alex@example.com. Never used in production.
 *
 * Session strategy is JWT (Credentials / ADR-036) — a raw database sessionToken is
 * not a Compact JWE and causes JWTSessionError (Invalid Compact JWE).
 */
import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { encode } from 'next-auth/jwt';

import { getDb } from '../../src/db/client';
import { authUsers, users } from '../../src/db/schema';

const ALEX_EMAIL = 'alex@example.com';
/** Must match Auth.js default cookie name (HTTP localhost → unprefixed). */
const SESSION_COOKIE = 'authjs.session-token';
const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;

export async function createAlexSampleSessionCookie(): Promise<{
  name: string;
  value: string;
} | null> {
  if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
    return null;
  }

  const db = getDb();
  const product = await db
    .select()
    .from(users)
    .where(eq(users.email, ALEX_EMAIL))
    .limit(1);
  if (!product[0]) return null;

  let authUserId = product[0].authUserId;
  if (!authUserId) {
    const [created] = await db
      .insert(authUsers)
      .values({
        id: randomUUID(),
        email: ALEX_EMAIL,
        name: 'Alex Sample',
        emailVerified: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      authUserId = created.id;
    } else {
      const existing = await db
        .select()
        .from(authUsers)
        .where(eq(authUsers.email, ALEX_EMAIL))
        .limit(1);
      authUserId = existing[0]?.id ?? null;
    }

    if (!authUserId) return null;
    await db
      .update(users)
      .set({ authUserId })
      .where(eq(users.id, product[0].id));
  }

  const value = await encode({
    token: {
      sub: authUserId,
      email: ALEX_EMAIL,
      name: 'Alex Sample',
      productUserId: product[0].id,
      isPlatformAdmin: product[0].isPlatformAdmin,
    },
    secret: process.env.AUTH_SECRET,
    salt: SESSION_COOKIE,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return { name: SESSION_COOKIE, value };
}
