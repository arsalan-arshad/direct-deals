/**
 * Accept / Decline a brief (API_ROUTES §4, USER_ROLES §4).
 * Idempotent: already-decided → already_decided. Domain module: no Next.js.
 */
import { and, eq } from 'drizzle-orm';

import { auditEvents, briefs, packages } from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import type { Mailer } from '@/src/modules/email/types';

import { budgetRangeLabel } from './budget-ranges';
import type { BriefDecisionInput } from './dashboard-schema';
import { loadIntroContacts } from './detail';
import { getActiveApprovalMode } from './list';
import {
  canDecideBrief,
  canViewCreatorBriefs,
  type DeciderRole,
} from './permissions';

export type DecideBriefResult =
  | {
      ok: true;
      status: 'accepted' | 'declined';
      decidedByRole: DeciderRole;
    }
  | {
      ok: false;
      code: 'not_found' | 'forbidden' | 'already_decided' | 'email_failed';
    };

export type DecideBriefEmailDeps = {
  mailer: Mailer;
  pepper: string;
  appOrigin: string;
  sendIntroEmails: (args: IntroEmailArgs) => Promise<unknown>;
  sendDeclineEmail: (args: DeclineEmailArgs) => Promise<unknown>;
};

export type IntroEmailArgs = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  briefId: string;
  brand: {
    contactName: string;
    contactEmail: string;
    brandName: string;
    brandWebsiteUrl: string;
  };
  packageTitle: string | null;
  campaignDatesLabel: string;
  budgetRangeLabel: string;
  creatorDisplayName: string;
  agencyName: string | null;
  creatorOrAgencyContactName: string;
  creatorOrAgencyContactEmail: string;
  creatorRecipients: Array<{ name: string | null; email: string }>;
};

export type DeclineEmailArgs = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  briefId: string;
  contactName: string;
  contactEmail: string;
  creatorDisplayName: string;
};

function campaignDatesLabel(input: {
  campaignStart: string | null;
  campaignEnd: string | null;
  campaignFlexible: boolean;
}): string {
  if (input.campaignFlexible) return 'Flexible';
  if (input.campaignStart && input.campaignEnd) {
    return `${input.campaignStart} – ${input.campaignEnd}`;
  }
  if (input.campaignStart) return input.campaignStart;
  return 'Not specified';
}

/**
 * Pure helper for tests: next status transition from `new` only.
 */
export function nextDecisionStatus(
  current: 'new' | 'accepted' | 'declined',
  decision: 'accepted' | 'declined',
):
  | { ok: true; status: 'accepted' | 'declined' }
  | { ok: false; code: 'already_decided' } {
  if (current !== 'new') {
    return { ok: false, code: 'already_decided' };
  }
  return { ok: true, status: decision };
}

export async function decideBrief(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  briefId: string;
  decision: BriefDecisionInput;
  email?: DecideBriefEmailDeps;
}): Promise<DecideBriefResult> {
  const { db, roles, briefId, decision, email } = input;

  const rows = await db
    .select({
      id: briefs.id,
      creatorId: briefs.creatorId,
      status: briefs.status,
      contactName: briefs.contactName,
      contactEmail: briefs.contactEmail,
      brandName: briefs.brandName,
      brandWebsiteUrl: briefs.brandWebsiteUrl,
      packageId: briefs.packageId,
      campaignStart: briefs.campaignStart,
      campaignEnd: briefs.campaignEnd,
      campaignFlexible: briefs.campaignFlexible,
      budgetRange: briefs.budgetRange,
      consentShareContact: briefs.consentShareContact,
    })
    .from(briefs)
    .where(eq(briefs.id, briefId))
    .limit(1);

  const brief = rows[0];
  if (!brief) return { ok: false, code: 'not_found' };

  if (!canViewCreatorBriefs(roles, brief.creatorId)) {
    return { ok: false, code: 'forbidden' };
  }

  const approvalMode = await getActiveApprovalMode(db, brief.creatorId);
  const capability = canDecideBrief({
    roles,
    creatorId: brief.creatorId,
    approvalMode,
  });
  if (!capability.allowed || !capability.decidedByRole) {
    return { ok: false, code: 'forbidden' };
  }

  const transition = nextDecisionStatus(brief.status, decision.decision);
  if (!transition.ok) {
    return { ok: false, code: 'already_decided' };
  }

  const decidedAt = new Date();
  const decidedByRole = capability.decidedByRole;

  // Race-safe: only update rows still in `new`.
  const updated = await db
    .update(briefs)
    .set({
      status: transition.status,
      decidedByUserId: roles.productUserId,
      decidedByRole,
      decidedAt,
      declineReasonCategory:
        transition.status === 'declined'
          ? (decision.declineReasonCategory ?? null)
          : null,
      updatedAt: decidedAt,
    })
    .where(and(eq(briefs.id, briefId), eq(briefs.status, 'new')))
    .returning({ id: briefs.id });

  if (!updated[0]) {
    return { ok: false, code: 'already_decided' };
  }

  await db.insert(auditEvents).values({
    entityType: 'brief',
    entityId: briefId,
    action:
      transition.status === 'accepted' ? 'brief.accepted' : 'brief.declined',
    actorType: 'user',
    actorUserId: roles.productUserId,
    metadata: {
      decidedByRole,
      declineReasonCategory: decision.declineReasonCategory ?? null,
    },
  });

  if (email) {
    const contacts = await loadIntroContacts(db, brief.creatorId);
    let packageTitle: string | null = null;
    if (brief.packageId) {
      const pkg = await db
        .select({ title: packages.title })
        .from(packages)
        .where(eq(packages.id, brief.packageId))
        .limit(1);
      packageTitle = pkg[0]?.title ?? null;
    }

    const datesLabel = campaignDatesLabel({
      campaignStart: brief.campaignStart,
      campaignEnd: brief.campaignEnd,
      campaignFlexible: brief.campaignFlexible,
    });

    try {
      if (transition.status === 'accepted') {
        const shareContact = pickShareContact({
          decidedByRole,
          contacts,
        });
        const creatorRecipients = uniqueRecipients([
          ...(contacts.owner ? [contacts.owner] : []),
          ...contacts.agencyMembers,
        ]);

        if (shareContact) {
          await email.sendIntroEmails({
            db,
            mailer: email.mailer,
            pepper: email.pepper,
            briefId,
            brand: {
              contactName: brief.contactName,
              contactEmail: brief.contactEmail,
              brandName: brief.brandName,
              brandWebsiteUrl: brief.brandWebsiteUrl,
            },
            packageTitle,
            campaignDatesLabel: datesLabel,
            budgetRangeLabel: budgetRangeLabel(brief.budgetRange),
            creatorDisplayName: contacts.creatorDisplayName,
            agencyName: contacts.agencyName,
            creatorOrAgencyContactName: shareContact.name,
            creatorOrAgencyContactEmail: shareContact.email,
            creatorRecipients,
          });
        } else {
          console.info('[email:decision]', {
            briefId,
            error: 'no_share_contact',
          });
        }
      } else {
        await email.sendDeclineEmail({
          db,
          mailer: email.mailer,
          pepper: email.pepper,
          briefId,
          contactName: brief.contactName,
          contactEmail: brief.contactEmail,
          creatorDisplayName: contacts.creatorDisplayName,
        });
      }
    } catch {
      // Decision already committed; email ledger / caller logs failures.
      console.info('[email:decision]', { briefId, error: 'send_failed' });
    }
  }

  return {
    ok: true,
    status: transition.status,
    decidedByRole,
  };
}

function pickShareContact(input: {
  decidedByRole: DeciderRole;
  contacts: Awaited<ReturnType<typeof loadIntroContacts>>;
}): { name: string; email: string } | null {
  const { decidedByRole, contacts } = input;

  if (decidedByRole === 'agency' && contacts.agencyMembers[0]) {
    const m = contacts.agencyMembers[0];
    return {
      name: m.name?.trim() || contacts.agencyName || 'Agency',
      email: m.email,
    };
  }

  if (contacts.owner) {
    return {
      name:
        contacts.owner.name?.trim() ||
        contacts.creatorDisplayName ||
        'Creator',
      email: contacts.owner.email,
    };
  }

  if (contacts.agencyMembers[0]) {
    const m = contacts.agencyMembers[0];
    return {
      name: m.name?.trim() || contacts.agencyName || 'Agency',
      email: m.email,
    };
  }

  return null;
}

function uniqueRecipients(
  list: Array<{ name: string | null; email: string }>,
): Array<{ name: string | null; email: string }> {
  const seen = new Set<string>();
  const out: Array<{ name: string | null; email: string }> = [];
  for (const item of list) {
    const key = item.email.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
