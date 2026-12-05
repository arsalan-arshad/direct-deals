/**
 * Agency roster: invite/link creators, accept, end, approval settings.
 * Domain module: no Next.js imports.
 */
import { and, eq } from 'drizzle-orm';

import {
  agencies,
  agencyCreators,
  auditEvents,
  creators,
  users,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import { normaliseHandle } from '@/src/modules/creators/handles';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import type { Mailer } from '@/src/modules/email/types';

import {
  canManageAgencyTeam,
  canPatchAgencyCreatorLink,
} from './permissions';
import type {
  InviteAgencyCreatorInput,
  PatchAgencyCreatorInput,
} from './schema';
import { sendAgencyInviteEmail } from './send-invite-email';

export type InviteCreatorResult =
  | {
      ok: true;
      creatorId: string;
      status: 'invited' | 'active';
      emailSent: boolean;
    }
  | {
      ok: false;
      code:
        | 'forbidden'
        | 'not_found'
        | 'already_linked'
        | 'active_elsewhere';
    };

export type PatchCreatorLinkResult =
  | { ok: true; status: 'invited' | 'active' | 'ended' }
  | {
      ok: false;
      code:
        | 'forbidden'
        | 'not_found'
        | 'invalid_transition'
        | 'active_elsewhere';
    };

async function writeAudit(
  db: CreatorsDb,
  input: {
    entityType: 'agency' | 'agency_creator';
    entityId: string;
    action: string;
    actorUserId: string;
    metadata: Record<string, string | boolean | null>;
  },
): Promise<void> {
  await db.insert(auditEvents).values({
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    actorType: 'user',
    actorUserId: input.actorUserId,
    metadata: input.metadata,
  });
}

export async function inviteAgencyCreator(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  agencyId: string;
  patch: InviteAgencyCreatorInput;
  mailer: Mailer;
  pepper: string;
  appOrigin: string;
}): Promise<InviteCreatorResult> {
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

  const handle = normaliseHandle(patch.handle);
  const creatorRows = await db
    .select({
      id: creators.id,
      ownerUserId: creators.ownerUserId,
    })
    .from(creators)
    .where(eq(creators.handle, handle))
    .limit(1);

  const creator = creatorRows[0];
  if (!creator) return { ok: false, code: 'not_found' };

  const existingLinks = await db
    .select({
      agencyId: agencyCreators.agencyId,
      status: agencyCreators.status,
    })
    .from(agencyCreators)
    .where(eq(agencyCreators.creatorId, creator.id));

  const sameAgency = existingLinks.find((l) => l.agencyId === agencyId);
  if (sameAgency && sameAgency.status !== 'ended') {
    return { ok: false, code: 'already_linked' };
  }

  const activeElsewhere = existingLinks.find(
    (l) => l.agencyId !== agencyId && l.status === 'active',
  );
  if (activeElsewhere) {
    return { ok: false, code: 'active_elsewhere' };
  }

  const activateNow =
    patch.activateImmediately === true && roles.isPlatformAdmin;
  const status: 'invited' | 'active' = activateNow ? 'active' : 'invited';

  if (sameAgency && sameAgency.status === 'ended') {
    await db
      .update(agencyCreators)
      .set({
        status,
        approvalMode: patch.approvalMode,
        agencyCanEdit: patch.agencyCanEdit,
        showManagedByBadge: patch.showManagedByBadge,
        endedAt: null,
      })
      .where(
        and(
          eq(agencyCreators.agencyId, agencyId),
          eq(agencyCreators.creatorId, creator.id),
        ),
      );
  } else {
    await db.insert(agencyCreators).values({
      agencyId,
      creatorId: creator.id,
      status,
      approvalMode: patch.approvalMode,
      agencyCanEdit: patch.agencyCanEdit,
      showManagedByBadge: patch.showManagedByBadge,
    });
  }

  await writeAudit(db, {
    entityType: 'agency_creator',
    entityId: creator.id,
    action: 'agency_creator.invited',
    actorUserId: roles.productUserId,
    metadata: {
      agencyId,
      status,
      approvalMode: patch.approvalMode,
    },
  });

  let emailSent = false;
  if (status === 'invited' && creator.ownerUserId) {
    const owner = await db
      .select({ email: users.email, name: users.name })
      .from(users)
      .where(eq(users.id, creator.ownerUserId))
      .limit(1);

    if (owner[0]?.email) {
      const inviterName = roles.name?.trim() || 'An agency';
      const inviteUrl = `${appOrigin.replace(/\/$/, '')}/dashboard`;
      const result = await sendAgencyInviteEmail({
        db,
        mailer,
        pepper,
        kind: 'creator_link_invite',
        recipientEmail: owner[0].email,
        inviterName,
        agencyName: agency.name,
        inviteUrl,
        creatorId: creator.id,
      });
      emailSent = result.sent;
    }
  }

  return {
    ok: true,
    creatorId: creator.id,
    status,
    emailSent,
  };
}

export async function patchAgencyCreatorLink(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  agencyId: string;
  creatorId: string;
  patch: PatchAgencyCreatorInput;
}): Promise<PatchCreatorLinkResult> {
  const { db, roles, agencyId, creatorId, patch } = input;

  if (!canPatchAgencyCreatorLink({ roles, agencyId, creatorId })) {
    return { ok: false, code: 'forbidden' };
  }

  const linkRows = await db
    .select({
      status: agencyCreators.status,
      approvalMode: agencyCreators.approvalMode,
      agencyCanEdit: agencyCreators.agencyCanEdit,
      showManagedByBadge: agencyCreators.showManagedByBadge,
    })
    .from(agencyCreators)
    .where(
      and(
        eq(agencyCreators.agencyId, agencyId),
        eq(agencyCreators.creatorId, creatorId),
      ),
    )
    .limit(1);

  const link = linkRows[0];
  if (!link) return { ok: false, code: 'not_found' };

  const isOwner = roles.ownedCreatorIds.includes(creatorId);
  const isAgencyAdmin = canManageAgencyTeam(roles, agencyId);
  const isPlatformAdmin = roles.isPlatformAdmin;

  // Settings changes: agency admin (or platform admin). Owner may accept/end only
  // unless they are also admin.
  const changingSettings =
    patch.approvalMode !== undefined ||
    patch.agencyCanEdit !== undefined ||
    patch.showManagedByBadge !== undefined;

  if (changingSettings && !isAgencyAdmin && !isPlatformAdmin) {
    return { ok: false, code: 'forbidden' };
  }

  let nextStatus = link.status;

  if (patch.status === 'active') {
    if (link.status === 'ended') {
      return { ok: false, code: 'invalid_transition' };
    }
    if (link.status === 'invited') {
      // Creator owner accepts; agency admin / platform admin may also activate (pilots).
      if (!isOwner && !isAgencyAdmin && !isPlatformAdmin) {
        return { ok: false, code: 'forbidden' };
      }
      const otherActive = await db
        .select({ agencyId: agencyCreators.agencyId })
        .from(agencyCreators)
        .where(
          and(
            eq(agencyCreators.creatorId, creatorId),
            eq(agencyCreators.status, 'active'),
          ),
        )
        .limit(1);
      if (otherActive[0] && otherActive[0].agencyId !== agencyId) {
        return { ok: false, code: 'active_elsewhere' };
      }
      nextStatus = 'active';
    }
  }

  if (patch.status === 'ended') {
    if (link.status === 'ended') {
      return { ok: false, code: 'invalid_transition' };
    }
    // Owner or agency admin may end.
    if (!isOwner && !isAgencyAdmin && !isPlatformAdmin) {
      return { ok: false, code: 'forbidden' };
    }
    nextStatus = 'ended';
  }

  await db
    .update(agencyCreators)
    .set({
      status: nextStatus,
      approvalMode: patch.approvalMode ?? link.approvalMode,
      agencyCanEdit: patch.agencyCanEdit ?? link.agencyCanEdit,
      showManagedByBadge: patch.showManagedByBadge ?? link.showManagedByBadge,
      endedAt: nextStatus === 'ended' ? new Date() : null,
    })
    .where(
      and(
        eq(agencyCreators.agencyId, agencyId),
        eq(agencyCreators.creatorId, creatorId),
      ),
    );

  await writeAudit(db, {
    entityType: 'agency_creator',
    entityId: creatorId,
    action:
      patch.status === 'ended'
        ? 'agency_creator.ended'
        : patch.status === 'active'
          ? 'agency_creator.accepted'
          : 'agency_creator.updated',
    actorUserId: roles.productUserId,
    metadata: {
      agencyId,
      status: nextStatus,
      approvalMode: patch.approvalMode ?? link.approvalMode,
    },
  });

  return { ok: true, status: nextStatus };
}
