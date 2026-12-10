/**
 * Optional E9 stats reminder — at most weekly per creator+recipient (docs/EMAILS.md).
 * Domain module: no Next.js imports. No cron wired; callable from admin/script.
 */
import { and, eq, gte, isNull } from 'drizzle-orm';

import {
  agencyCreators,
  agencyMembers,
  creatorStats,
  creators,
  emailSuppressions,
  outboundEmails,
  users,
} from '@/src/db/schema';
import { hashWithPepper } from '@/src/modules/briefs/hash';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { formatDisplayDate } from '@/src/modules/creators/public-page';
import {
  findStaleStats,
  oldestStaleStatDate,
} from '@/src/modules/creators/stale-stats';

import {
  statsReminderHtml,
  statsReminderSubject,
  statsReminderText,
} from './templates/stats-reminder';
import type { Mailer } from './types';
import { EMAIL_TYPE_STATS_REMINDER } from './types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type SendStatsReminderInput = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  creatorId: string;
  staleAfterDays: number;
  appOrigin: string;
  now?: Date;
};

export type SendStatsReminderResult =
  | {
      ok: true;
      skipped: boolean;
      reason?: 'not_stale' | 'no_recipients' | 'already_sent_this_week';
      sentCount: number;
    }
  | { ok: false; error: string };

async function claimCreatorScopedEmail(input: {
  db: CreatorsDb;
  pepper: string;
  creatorId: string;
  emailType: string;
  recipientEmail: string;
  now: Date;
}): Promise<
  | { ok: true; claimed: true; ledgerId: string }
  | {
      ok: true;
      claimed: false;
      reason: 'duplicate' | 'suppressed' | 'already_sent_this_week';
    }
> {
  const recipientHash = hashWithPepper(input.recipientEmail, input.pepper);

  const suppressed = await input.db
    .select({ emailHash: emailSuppressions.emailHash })
    .from(emailSuppressions)
    .where(eq(emailSuppressions.emailHash, recipientHash))
    .limit(1);

  if (suppressed[0]) {
    await input.db.insert(outboundEmails).values({
      briefId: null,
      creatorId: input.creatorId,
      emailType: input.emailType,
      recipientHash,
      status: 'suppressed',
    });
    return { ok: true, claimed: false, reason: 'suppressed' };
  }

  const weekAgo = new Date(input.now.getTime() - WEEK_MS);
  const recent = await input.db
    .select({ id: outboundEmails.id })
    .from(outboundEmails)
    .where(
      and(
        eq(outboundEmails.creatorId, input.creatorId),
        eq(outboundEmails.emailType, input.emailType),
        eq(outboundEmails.recipientHash, recipientHash),
        isNull(outboundEmails.briefId),
        gte(outboundEmails.createdAt, weekAgo),
      ),
    )
    .limit(1);

  if (recent[0]) {
    return { ok: true, claimed: false, reason: 'already_sent_this_week' };
  }

  const claimed = await input.db
    .insert(outboundEmails)
    .values({
      briefId: null,
      creatorId: input.creatorId,
      emailType: input.emailType,
      recipientHash,
      status: 'queued',
    })
    .returning({ id: outboundEmails.id });

  if (!claimed[0]) {
    return { ok: true, claimed: false, reason: 'duplicate' };
  }

  return { ok: true, claimed: true, ledgerId: claimed[0].id };
}

/**
 * Send E9 to creator owner + agency members who can edit, when visible stats are stale.
 */
export async function sendStatsReminder(
  input: SendStatsReminderInput,
): Promise<SendStatsReminderResult> {
  const now = input.now ?? new Date();

  const creatorRows = await input.db
    .select({
      id: creators.id,
      displayName: creators.displayName,
      ownerUserId: creators.ownerUserId,
      visibility: creators.visibility,
    })
    .from(creators)
    .where(eq(creators.id, input.creatorId))
    .limit(1);

  const creator = creatorRows[0];
  if (!creator) return { ok: false, error: 'creator_not_found' };
  if (creator.visibility === 'demo_private') {
    return { ok: true, skipped: true, reason: 'not_stale', sentCount: 0 };
  }

  const stats = await input.db
    .select({
      platform: creatorStats.platform,
      isVisible: creatorStats.isVisible,
      followerCount: creatorStats.followerCount,
      statUpdatedAt: creatorStats.statUpdatedAt,
    })
    .from(creatorStats)
    .where(eq(creatorStats.creatorId, input.creatorId));

  const stale = findStaleStats(stats, input.staleAfterDays, now);
  if (stale.length === 0) {
    return { ok: true, skipped: true, reason: 'not_stale', sentCount: 0 };
  }

  const oldest = oldestStaleStatDate(stale);
  const oldestStatDate = oldest
    ? formatDisplayDate(oldest)
    : 'an unknown date';

  const recipients = new Map<string, { email: string; name: string }>();

  if (creator.ownerUserId) {
    const owner = await input.db
      .select({ email: users.email, name: users.name })
      .from(users)
      .where(eq(users.id, creator.ownerUserId))
      .limit(1);
    if (owner[0]) {
      recipients.set(owner[0].email, {
        email: owner[0].email,
        name: owner[0].name?.trim() || 'there',
      });
    }
  }

  const agencyLinks = await input.db
    .select({
      agencyId: agencyCreators.agencyId,
      agencyCanEdit: agencyCreators.agencyCanEdit,
    })
    .from(agencyCreators)
    .where(
      and(
        eq(agencyCreators.creatorId, input.creatorId),
        eq(agencyCreators.status, 'active'),
      ),
    );

  for (const link of agencyLinks) {
    if (!link.agencyCanEdit) continue;
    const members = await input.db
      .select({ email: users.email, name: users.name })
      .from(agencyMembers)
      .innerJoin(users, eq(agencyMembers.userId, users.id))
      .where(eq(agencyMembers.agencyId, link.agencyId));
    for (const m of members) {
      recipients.set(m.email, {
        email: m.email,
        name: m.name?.trim() || 'there',
      });
    }
  }

  if (recipients.size === 0) {
    return { ok: true, skipped: true, reason: 'no_recipients', sentCount: 0 };
  }

  const origin = input.appOrigin.replace(/\/$/, '');
  const editorStatsUrl = `${origin}/dashboard/creators/${input.creatorId}/edit?tab=stats`;
  let sentCount = 0;
  let anyWeekSkip = false;

  for (const recipient of recipients.values()) {
    const claim = await claimCreatorScopedEmail({
      db: input.db,
      pepper: input.pepper,
      creatorId: input.creatorId,
      emailType: EMAIL_TYPE_STATS_REMINDER,
      recipientEmail: recipient.email,
      now,
    });

    if (!claim.claimed) {
      if (claim.reason === 'already_sent_this_week') anyWeekSkip = true;
      continue;
    }

    const params = {
      recipientName: recipient.name,
      creatorDisplayName: creator.displayName,
      oldestStatDate,
      editorStatsUrl,
    };

    const sent = await input.mailer.send({
      to: recipient.email,
      subject: statsReminderSubject(),
      text: statsReminderText(params),
      html: statsReminderHtml(params),
    });

    if (!sent.ok) {
      await input.db
        .update(outboundEmails)
        .set({
          status: 'failed',
          providerErrorCode: sent.error.slice(0, 200),
        })
        .where(eq(outboundEmails.id, claim.ledgerId));
      return { ok: false, error: sent.error };
    }

    await input.db
      .update(outboundEmails)
      .set({
        status: 'sent',
        providerMessageId: sent.providerMessageId,
        providerErrorCode: null,
        sentAt: now,
      })
      .where(eq(outboundEmails.id, claim.ledgerId));

    sentCount += 1;
  }

  if (sentCount === 0 && anyWeekSkip) {
    return {
      ok: true,
      skipped: true,
      reason: 'already_sent_this_week',
      sentCount: 0,
    };
  }

  return { ok: true, skipped: sentCount === 0, sentCount };
}
