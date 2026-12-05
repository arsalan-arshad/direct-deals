/**
 * Insert an Auth.js database session for Playwright when AUTH_SECRET + DATABASE_URL
 * are available. Uses fictional seed user alex@example.com. Never used in production.
 */
import { createHash, randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { getDb } from '../../src/db/client';
import { authSessions, authUsers, users } from '../../src/db/schema';

const ALEX_EMAIL = 'alex@example.com';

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

  const sessionToken = createHash('sha256')
    .update(`e2e-session-${randomUUID()}`)
    .digest('hex');

  await db.insert(authSessions).values({
    sessionToken,
    userId: authUserId,
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  // HTTP localhost → unprefixed cookie (Auth.js v5).
  return { name: 'authjs.session-token', value: sessionToken };
}
