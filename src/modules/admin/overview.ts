/**
 * Admin overview counts.
 * Domain module: no Next.js imports.
 */
import { count, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schema from '@/src/db/schema';
import {
  agencies,
  briefs,
  creators,
  outboundEmails,
  users,
} from '@/src/db/schema';

export type AdminDb = PostgresJsDatabase<typeof schema>;

export type AdminOverviewCounts = {
  users: number;
  creators: number;
  pendingReview: number;
  livePages: number;
  agencies: number;
  briefs: number;
  briefsNew: number;
  emailsSent: number;
};

export async function getAdminOverview(db: AdminDb): Promise<AdminOverviewCounts> {
  const [
    usersCount,
    creatorsCount,
    pendingCount,
    liveCount,
    agenciesCount,
    briefsCount,
    briefsNewCount,
    emailsCount,
  ] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(creators),
    db
      .select({ n: count() })
      .from(creators)
      .where(eq(creators.visibility, 'pending_review')),
    db
      .select({ n: count() })
      .from(creators)
      .where(eq(creators.visibility, 'live')),
    db.select({ n: count() }).from(agencies),
    db.select({ n: count() }).from(briefs),
    db.select({ n: count() }).from(briefs).where(eq(briefs.status, 'new')),
    db
      .select({ n: count() })
      .from(outboundEmails)
      .where(eq(outboundEmails.status, 'sent')),
  ]);

  return {
    users: usersCount[0]?.n ?? 0,
    creators: creatorsCount[0]?.n ?? 0,
    pendingReview: pendingCount[0]?.n ?? 0,
    livePages: liveCount[0]?.n ?? 0,
    agencies: agenciesCount[0]?.n ?? 0,
    briefs: briefsCount[0]?.n ?? 0,
    briefsNew: briefsNewCount[0]?.n ?? 0,
    emailsSent: emailsCount[0]?.n ?? 0,
  };
}
