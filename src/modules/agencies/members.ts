/**
 * Agency team: invite / remove members (docs/API_ROUTES.md §6).
 * Domain module: no Next.js imports.
 */
import { and, eq } from 'drizzle-orm';

import {
  agencies,
  agencyMembers,
  auditEvents,
  users,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import { normaliseEmail } from '@/src/modules/auth/normalise-email';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import type { Mailer } from '@/src/modules/email/types';

import { canManageAgencyTeam } from './permissions';
import type { InviteAgencyMemberInput } from './schema';
import { sendAgencyInviteEmail } from './send-invite-email';

export type InviteMemberResult =
  | { ok: true; userId: string; createdUser: boolean; emailSent: boolean }
  | {
      ok: false;
      code: 'forbidden' | 'not_found' | 'already_member';
    };

export type RemoveMemberResult =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'forbidden'
        | 'not_found'
        | 'cannot_remove_self'
        | 'last_admin';
    };

async function writeAudit(
  db: CreatorsDb,
  input: {
    entityId: string;
    action: string;
    actorUserId: string;
    metadata: Record<string, string | boolean | null>;
  },
): Promise<void> {
  await db.insert(auditEvents).values({
    entityType: 'agency',
    entityId: input.entityId,
    action: input.action,
    actorType: 'user',
    actorUserId: input.actorUserId,
    metadata: input.metadata,
  });
}

export async function inviteAgencyMember(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  agencyId: string;
  patch: InviteAgencyMemberInput;
  mailer: Mailer;
  pepper: string;
  appOrigin: string;
}): Promise<InviteMemberResult> {
  const { db, roles, agencyId, patch, mailer, pepper, appOrigin } = input;

  if (!canManageAgencyTeam(roles, agencyId)) {
    return { ok: false, code: 'forbidden' };
  }

  const agencyRows = await db
    .select({ id: agencies.id, name: agencies.name })
    .from(agencies)
    .where(eq(agencies.id, agencyId))
    .limit(1);
  const agency = agencyRows[0];
  if (!agency) return { ok: false, code: 'not_found' };

  const email = normaliseEmail(patch.email);

  let createdUser = false;
  let userId: string;

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing[0]) {
    userId = existing[0].id;
  } else {
    const [created] = await db
      .insert(users)
      .values({
        email,
        name: patch.name?.trim() || null,
        isPlatformAdmin: false,
      })
      .returning({ id: users.id });
    if (!created) return { ok: false, code: 'not_found' };
    userId = created.id;
    createdUser = true;
  }

  const already = await db
    .select({ userId: agencyMembers.userId })
    .from(agencyMembers)
    .where(
      and(
        eq(agencyMembers.agencyId, agencyId),
        eq(agencyMembers.userId, userId),
      ),
    )
    .limit(1);

  if (already[0]) {
    return { ok: false, code: 'already_member' };
  }

  await db.insert(agencyMembers).values({
    agencyId,
    userId,
    role: patch.role,
  });

  await writeAudit(db, {
    entityId: agencyId,
    action: 'agency.member_invited',
    actorUserId: roles.productUserId,
    metadata: {
      invitedUserId: userId,
      role: patch.role,
      createdUser,
    },
  });

  const inviterName = roles.name?.trim() || 'A teammate';
  const inviteUrl = `${appOrigin.replace(/\/$/, '')}/login`;

  const emailResult = await sendAgencyInviteEmail({
    db,
    mailer,
    pepper,
    kind: 'agency_invite',
    recipientEmail: email,
    inviterName,
    agencyName: agency.name,
    inviteUrl,
    creatorId: null,
  });

  return {
    ok: true,
    userId,
    createdUser,
    emailSent: emailResult.sent,
  };
}

export async function removeAgencyMember(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  agencyId: string;
  userId: string;
}): Promise<RemoveMemberResult> {
  const { db, roles, agencyId, userId } = input;

  if (!canManageAgencyTeam(roles, agencyId)) {
    return { ok: false, code: 'forbidden' };
  }

  if (userId === roles.productUserId) {
    return { ok: false, code: 'cannot_remove_self' };
  }

  const target = await db
    .select({ role: agencyMembers.role })
    .from(agencyMembers)
    .where(
      and(
        eq(agencyMembers.agencyId, agencyId),
        eq(agencyMembers.userId, userId),
      ),
    )
    .limit(1);

  if (!target[0]) {
    return { ok: false, code: 'not_found' };
  }

  if (target[0].role === 'admin') {
    const admins = await db
      .select({ userId: agencyMembers.userId })
      .from(agencyMembers)
      .where(
        and(
          eq(agencyMembers.agencyId, agencyId),
          eq(agencyMembers.role, 'admin'),
        ),
      );
    if (admins.length <= 1) {
      return { ok: false, code: 'last_admin' };
    }
  }

  await db
    .delete(agencyMembers)
    .where(
      and(
        eq(agencyMembers.agencyId, agencyId),
        eq(agencyMembers.userId, userId),
      ),
    );

  await writeAudit(db, {
    entityId: agencyId,
    action: 'agency.member_removed',
    actorUserId: roles.productUserId,
    metadata: { removedUserId: userId, role: target[0].role },
  });

  return { ok: true };
}
