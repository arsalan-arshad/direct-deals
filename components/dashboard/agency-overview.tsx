'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import type { AgencyOverview } from '@/src/modules/agencies';

type Props = {
  initial: AgencyOverview;
};

type ApprovalMode = 'creator' | 'agency' | 'either';

export function AgencyOverviewPanel({ initial }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<'admin' | 'member'>('member');
  const [creatorHandle, setCreatorHandle] = useState('');

  async function api(
    path: string,
    init: RequestInit,
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    const res = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    if (res.ok) return { ok: true };
    let message = 'Something went wrong.';
    try {
      const body = (await res.json()) as {
        error?: { message?: string };
      };
      if (body.error?.message) message = body.error.message;
    } catch {
      // ignore
    }
    return { ok: false, message };
  }

  function refresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  async function onInviteMember(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const result = await api(`/api/agencies/${initial.id}/members`, {
      method: 'POST',
      body: JSON.stringify({ email: memberEmail, role: memberRole }),
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMemberEmail('');
    refresh();
  }

  async function onRemoveMember(userId: string) {
    setError(null);
    const result = await api(`/api/agencies/${initial.id}/members/${userId}`, {
      method: 'DELETE',
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    refresh();
  }

  async function onInviteCreator(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const result = await api(`/api/agencies/${initial.id}/creators`, {
      method: 'POST',
      body: JSON.stringify({ handle: creatorHandle }),
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setCreatorHandle('');
    refresh();
  }

  async function onPatchCreator(
    creatorId: string,
    body: Record<string, string | boolean>,
  ) {
    setError(null);
    const result = await api(
      `/api/agencies/${initial.id}/creators/${creatorId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    );
    if (!result.ok) {
      setError(result.message);
      return;
    }
    refresh();
  }

  return (
    <div className="space-y-10">
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--dd-radius-md)] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </p>
      ) : null}

      <section>
        <h2 className="text-sm font-semibold tracking-wide text-[var(--dd-color-ink)] uppercase">
          Roster
        </h2>
        <ul className="mt-3 space-y-3">
          {initial.roster.length === 0 ? (
            <li className="rounded-[var(--dd-radius-md)] border border-dashed border-[var(--dd-color-border)] px-4 py-6 text-sm text-[var(--dd-color-ink-soft)]">
              No creators on the roster yet.
            </li>
          ) : (
            initial.roster.map((c) => (
              <li
                key={c.creatorId}
                className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[var(--dd-color-ink)]">
                      {c.displayName}{' '}
                      <span className="font-normal text-[var(--dd-color-ink-soft)]">
                        @{c.handle}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-[var(--dd-color-ink-soft)]">
                      {c.status === 'active'
                        ? `New briefs: ${c.newBriefCount}`
                        : c.status === 'invited'
                          ? 'Invite pending'
                          : c.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {c.status === 'active' && c.canEditPage ? (
                      <Link
                        href={`/dashboard/creators/${c.creatorId}/edit`}
                        className="inline-flex h-9 items-center rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 text-sm hover:bg-[var(--dd-color-paper)]"
                      >
                        Edit page
                      </Link>
                    ) : null}
                    {c.status === 'active' ? (
                      <Link
                        href={`/dashboard?creatorId=${c.creatorId}`}
                        className="inline-flex h-9 items-center rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 text-sm hover:bg-[var(--dd-color-paper)]"
                      >
                        Briefs
                      </Link>
                    ) : null}
                    {initial.canManageTeam && c.status === 'invited' ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          void onPatchCreator(c.creatorId, {
                            status: 'active',
                          })
                        }
                      >
                        Activate
                      </Button>
                    ) : null}
                    {initial.canManageTeam && c.status !== 'ended' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          void onPatchCreator(c.creatorId, {
                            status: 'ended',
                          })
                        }
                      >
                        End link
                      </Button>
                    ) : null}
                  </div>
                </div>

                {initial.canManageTeam && c.status !== 'ended' ? (
                  <fieldset className="mt-4">
                    <legend className="text-sm font-medium text-[var(--dd-color-ink)]">
                      Approval setting
                    </legend>
                    <div className="mt-2 flex flex-wrap gap-4 text-sm text-[var(--dd-color-ink-soft)]">
                      {(
                        [
                          ['creator', 'Creator'],
                          ['agency', 'Agency'],
                          ['either', 'Either'],
                        ] as const
                      ).map(([value, label]) => (
                        <label
                          key={value}
                          className="inline-flex items-center gap-2"
                        >
                          <input
                            type="radio"
                            name={`approval-${c.creatorId}`}
                            value={value}
                            checked={c.approvalMode === value}
                            disabled={pending}
                            onChange={() =>
                              void onPatchCreator(c.creatorId, {
                                approvalMode: value as ApprovalMode,
                              })
                            }
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-4 text-sm text-[var(--dd-color-ink-soft)]">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={c.agencyCanEdit}
                          disabled={pending}
                          onChange={(e) =>
                            void onPatchCreator(c.creatorId, {
                              agencyCanEdit: e.target.checked,
                            })
                          }
                        />
                        Agency can edit page
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={c.showManagedByBadge}
                          disabled={pending}
                          onChange={(e) =>
                            void onPatchCreator(c.creatorId, {
                              showManagedByBadge: e.target.checked,
                            })
                          }
                        />
                        Show “Managed by” badge
                      </label>
                    </div>
                  </fieldset>
                ) : (
                  <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
                    Approval: {c.approvalMode}
                  </p>
                )}
              </li>
            ))
          )}
        </ul>

        {initial.canManageTeam ? (
          <form
            onSubmit={(e) => void onInviteCreator(e)}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div>
              <label
                htmlFor="invite-creator-handle"
                className="block text-sm font-medium text-[var(--dd-color-ink)]"
              >
                Invite creator
              </label>
              <input
                id="invite-creator-handle"
                value={creatorHandle}
                onChange={(e) => setCreatorHandle(e.target.value)}
                placeholder="@handle"
                required
                className="mt-1 w-48 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" size="sm" disabled={pending}>
              + Invite creator
            </Button>
          </form>
        ) : null}
      </section>

      <section>
        <h2 className="text-sm font-semibold tracking-wide text-[var(--dd-color-ink)] uppercase">
          Team
        </h2>
        <ul className="mt-3 space-y-2">
          {initial.team.map((m) => (
            <li
              key={m.userId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-3 text-sm"
            >
              <span className="text-[var(--dd-color-ink)]">
                {m.name?.trim() || m.email}{' '}
                <span className="text-[var(--dd-color-ink-soft)]">
                  · {m.role}
                </span>
              </span>
              {initial.canManageTeam ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => void onRemoveMember(m.userId)}
                >
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ul>

        {initial.canManageTeam ? (
          <form
            onSubmit={(e) => void onInviteMember(e)}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div>
              <label
                htmlFor="invite-member-email"
                className="block text-sm font-medium text-[var(--dd-color-ink)]"
              >
                Invite member
              </label>
              <input
                id="invite-member-email"
                type="email"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className="mt-1 w-56 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="invite-member-role"
                className="block text-sm font-medium text-[var(--dd-color-ink)]"
              >
                Role
              </label>
              <select
                id="invite-member-role"
                value={memberRole}
                onChange={(e) =>
                  setMemberRole(e.target.value as 'admin' | 'member')
                }
                className="mt-1 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
              >
                <option value="member">member</option>
                <option value="admin">admin</option>
              </select>
            </div>
            <Button type="submit" size="sm" disabled={pending}>
              + Invite member
            </Button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
