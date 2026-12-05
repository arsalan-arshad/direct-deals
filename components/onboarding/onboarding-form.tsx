'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

type Role = 'creator' | 'agency' | null;

export function OnboardingForm() {
  const router = useRouter();
  const [role, setRole] = useState<Role>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [verificationCode, setVerificationCode] = useState<string | null>(null);

  function submitCreator(formData: FormData) {
    setError(null);
    const handle = String(formData.get('handle') ?? '');
    const displayName = String(formData.get('displayName') ?? '');
    const bio = String(formData.get('bio') ?? '');
    const niche = String(formData.get('niche') ?? '');
    const bookMeForRaw = String(formData.get('bookMeFor') ?? '');
    const ownershipVerificationMethod = String(
      formData.get('ownershipVerificationMethod') ?? 'bio_code',
    );
    const ownershipProofUrl = String(formData.get('ownershipProofUrl') ?? '');
    const igFollowers = String(formData.get('igFollowers') ?? '').trim();
    const packageTitle = String(formData.get('packageTitle') ?? '').trim();
    const noGo = String(formData.get('noGo') ?? '').trim();

    const stats: Array<{
      platform: 'instagram';
      profileUrl: string | null;
      followerCount: number | null;
    }> = [];
    if (igFollowers || formData.get('igUrl')) {
      const count = igFollowers ? Number(igFollowers) : null;
      stats.push({
        platform: 'instagram',
        profileUrl: String(formData.get('igUrl') ?? '') || null,
        followerCount:
          count !== null && Number.isFinite(count) ? count : null,
      });
    }

    const packages = packageTitle
      ? [
          {
            title: packageTitle,
            displayMode: 'request_quote' as const,
          },
        ]
      : [];

    const noGoRules = noGo
      ? noGo
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((customLabel) => ({ customLabel, isPublic: true }))
      : [];

    startTransition(async () => {
      const res = await fetch('/api/onboarding/creator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle,
          displayName,
          bio: bio || null,
          niche: niche || null,
          bookMeFor: bookMeForRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          ownershipVerificationMethod,
          ownershipProofUrl: ownershipProofUrl || null,
          stats,
          packages,
          noGoRules,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ownershipVerificationCode?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Could not create your page.');
        return;
      }
      setVerificationCode(data.ownershipVerificationCode ?? null);
      router.push('/dashboard');
      router.refresh();
    });
  }

  function submitAgency(formData: FormData) {
    setError(null);
    const name = String(formData.get('name') ?? '');
    const websiteUrl = String(formData.get('websiteUrl') ?? '');
    const invitesRaw = String(formData.get('inviteHandles') ?? '');
    startTransition(async () => {
      const res = await fetch('/api/onboarding/agency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          websiteUrl: websiteUrl || null,
          inviteCreatorHandles: invitesRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Could not create your agency.');
        return;
      }
      router.push('/dashboard/agency');
      router.refresh();
    });
  }

  return (
    <div className="mt-8 space-y-6">
      {!role ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setRole('creator')}
            className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-5 text-left hover:border-[var(--dd-color-accent)]"
          >
            <span className="block text-lg font-semibold text-[var(--dd-color-ink)]">
              Creator
            </span>
            <span className="mt-1 block text-sm text-[var(--dd-color-ink-soft)]">
              Create your public page for brands to send briefs.
            </span>
          </button>
          <button
            type="button"
            onClick={() => setRole('agency')}
            className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-5 text-left hover:border-[var(--dd-color-accent)]"
          >
            <span className="block text-lg font-semibold text-[var(--dd-color-ink)]">
              Agency
            </span>
            <span className="mt-1 block text-sm text-[var(--dd-color-ink-soft)]">
              Manage a roster of creators and shared inbox.
            </span>
          </button>
        </div>
      ) : null}

      {role === 'creator' ? (
        <form action={submitCreator} className="space-y-4">
          <button
            type="button"
            className="text-sm text-[var(--dd-color-accent)] underline"
            onClick={() => setRole(null)}
          >
            Back
          </button>
          <div>
            <label htmlFor="handle" className="block text-sm font-medium">
              Handle
            </label>
            <input
              id="handle"
              name="handle"
              required
              pattern="[A-Za-z0-9._]{2,30}"
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
              placeholder="yourhandle"
            />
            <p className="mt-1 text-xs text-[var(--dd-color-muted)]">
              Letters, numbers, . and _ only. Your page will be /@handle after approval.
            </p>
          </div>
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium">
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              required
              maxLength={120}
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="niche" className="block text-sm font-medium">
              Niche
            </label>
            <input
              id="niche"
              name="niche"
              maxLength={80}
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
              placeholder="Travel, Beauty, Tech…"
            />
          </div>
          <div>
            <label htmlFor="bio" className="block text-sm font-medium">
              Bio
            </label>
            <textarea
              id="bio"
              name="bio"
              maxLength={400}
              rows={3}
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="bookMeFor" className="block text-sm font-medium">
              Book me for (comma-separated)
            </label>
            <input
              id="bookMeFor"
              name="bookMeFor"
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
              placeholder="Reels, Events, Presenting"
            />
          </div>
          <fieldset className="space-y-2 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] px-3 py-3">
            <legend className="px-1 text-sm font-medium">Instagram (optional)</legend>
            <label htmlFor="igUrl" className="block text-xs text-[var(--dd-color-muted)]">
              Profile URL
            </label>
            <input
              id="igUrl"
              name="igUrl"
              type="url"
              className="w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
            />
            <label htmlFor="igFollowers" className="block text-xs text-[var(--dd-color-muted)]">
              Follower count (leave blank for &quot;Not visible&quot;)
            </label>
            <input
              id="igFollowers"
              name="igFollowers"
              type="number"
              min={0}
              className="w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
            />
          </fieldset>
          <div>
            <label htmlFor="packageTitle" className="block text-sm font-medium">
              First package / offer (optional)
            </label>
            <input
              id="packageTitle"
              name="packageTitle"
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
              placeholder="1 Reel + 3 Stories"
            />
          </div>
          <div>
            <label htmlFor="noGo" className="block text-sm font-medium">
              No-go categories (comma-separated, optional)
            </label>
            <input
              id="noGo"
              name="noGo"
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
              placeholder="Alcohol, Gambling"
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Ownership verification</legend>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="ownershipVerificationMethod"
                value="bio_code"
                defaultChecked
              />
              I will add a verification code to my IG/TikTok bio
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="ownershipVerificationMethod" value="profile_link" />
              I will provide a profile link for admin review
            </label>
            <label htmlFor="ownershipProofUrl" className="block text-xs text-[var(--dd-color-muted)]">
              Profile link (required if you chose link)
            </label>
            <input
              id="ownershipProofUrl"
              name="ownershipProofUrl"
              type="url"
              className="w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
            />
          </fieldset>
          {error ? (
            <p role="alert" className="text-sm text-[var(--dd-color-ink-soft)]">
              {error}
            </p>
          ) : null}
          {verificationCode ? (
            <p className="text-sm" data-testid="ownership-code">
              Add this code to your bio: <strong>{verificationCode}</strong>
            </p>
          ) : null}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? 'Creating…' : 'Create page for review'}
          </Button>
        </form>
      ) : null}

      {role === 'agency' ? (
        <form action={submitAgency} className="space-y-4">
          <button
            type="button"
            className="text-sm text-[var(--dd-color-accent)] underline"
            onClick={() => setRole(null)}
          >
            Back
          </button>
          <div>
            <label htmlFor="name" className="block text-sm font-medium">
              Agency name
            </label>
            <input
              id="name"
              name="name"
              required
              maxLength={120}
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="websiteUrl" className="block text-sm font-medium">
              Website (optional)
            </label>
            <input
              id="websiteUrl"
              name="websiteUrl"
              type="url"
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="inviteHandles" className="block text-sm font-medium">
              Invite creators by handle (comma-separated, optional)
            </label>
            <input
              id="inviteHandles"
              name="inviteHandles"
              className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2"
              placeholder="alex, jordan"
            />
            <p className="mt-1 text-xs text-[var(--dd-color-muted)]">
              Creators must already have a page. They accept the invite from their dashboard.
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-[var(--dd-color-ink-soft)]">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? 'Creating…' : 'Create agency'}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
