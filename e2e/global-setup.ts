/**
 * Reset IP/email rate-limit buckets so brief/login E2E isn't poisoned by prior runs.
 */
import { sql } from 'drizzle-orm';

import { getDb } from '../src/db/client';

export default async function globalSetup(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    await getDb().execute(sql`DELETE FROM rate_limit_buckets`);
  } catch {
    // Table may not exist yet in a fresh DB; tests that need it will fail clearly.
  }
}
