/**
 * Weekly E9 sweep: send stats reminders for creators with stale visible stats.
 * Idempotent via sendStatsReminder ledger claims. Domain module: no Next.js.
 */
import { inArray } from 'drizzle-orm';

import { creators } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { sendStatsReminder } from './send-stats-reminder';
import type { Mailer } from './types';

export type RunWeeklyStatsRemindersResult = {
  scanned: number;
  sent: number;
  skipped: number;
  errors: number;
};

export async function runWeeklyStatsReminders(input: {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  staleAfterDays: number;
  appOrigin: string;
}): Promise<RunWeeklyStatsRemindersResult> {
  const rows = await input.db
    .select({ id: creators.id })
    .from(creators)
    .where(inArray(creators.visibility, ['live', 'unlisted']));

  let sent = 0;
  let skipped = 0;
  let errors = 0;

  for (const row of rows) {
    try {
      const result = await sendStatsReminder({
        db: input.db,
        mailer: input.mailer,
        pepper: input.pepper,
        creatorId: row.id,
        staleAfterDays: input.staleAfterDays,
        appOrigin: input.appOrigin,
      });
      if (!result.ok) {
        errors += 1;
        continue;
      }
      if (result.skipped) {
        skipped += 1;
      } else {
        sent += result.sentCount;
      }
    } catch {
      errors += 1;
    }
  }

  return {
    scanned: rows.length,
    sent,
    skipped,
    errors,
  };
}
