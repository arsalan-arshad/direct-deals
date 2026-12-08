'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { StaleStatsBanner } from '@/components/dashboard/stale-stats-banner';
import type { CreatorEditorData } from '@/src/modules/creators';
import { PLATFORM_VALUES, platformLabel } from '@/src/modules/creators';
import { formatDisplayDate } from '@/src/modules/creators/public-page';

export type EditorTab =
  | 'profile'
  | 'stats'
  | 'past-brands'
  | 'packages'
  | 'no-go'
  | 'settings';

const TABS: Array<{ id: EditorTab; label: string }> = [
  { id: 'profile', label: 'Profile' },
  { id: 'stats', label: 'Stats' },
  { id: 'past-brands', label: 'Past brands' },
  { id: 'packages', label: 'Packages' },
  { id: 'no-go', label: 'No-go' },
  { id: 'settings', label: 'Settings' },
];

type Props = {
  initial: CreatorEditorData;
  staleAfterDays: number;
  isPlatformAdmin: boolean;
  initialTab: EditorTab;
};

type StatDraft = {
  platform: (typeof PLATFORM_VALUES)[number];
  followerCount: string;
  isVisible: boolean;
  profileUrl: string;
};

type BrandDraft = {
  name: string;
  linkUrl: string;
  logoUrl: string;
};

type PackageDraft = {
  id?: string;
  title: string;
  description: string;
  displayMode: 'starting_from' | 'request_quote';
  startingFromLabel: string;
  isActive: boolean;
};

type NoGoDraft = {
  categoryId: string | null;
  customLabel: string;
  isPublic: boolean;
};

function emptyStat(
  platform: (typeof PLATFORM_VALUES)[number],
): StatDraft {
  return {
    platform,
    followerCount: '',
    isVisible: false,
    profileUrl: '',
  };
}

export function PageEditor({
  initial,
  staleAfterDays,
  isPlatformAdmin,
  initialTab,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<EditorTab>(initialTab);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [displayName, setDisplayName] = useState(initial.displayName);
  const [bio, setBio] = useState(initial.bio ?? '');
  const [photoUrl, setPhotoUrl] = useState(initial.photoUrl ?? '');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [locationLabel, setLocationLabel] = useState(
    initial.locationLabel ?? '',
  );
  const [bookMeFor, setBookMeFor] = useState(initial.bookMeFor.join(', '));

  const [stats, setStats] = useState<StatDraft[]>(() => {
    const byPlatform = new Map(
      initial.stats.map((s) => [
        s.platform,
        {
          platform: s.platform,
          followerCount:
            s.followerCount === null || s.followerCount === undefined
              ? ''
              : String(s.followerCount),
          isVisible: s.isVisible && s.followerCount !== null,
          profileUrl: s.profileUrl ?? '',
        } satisfies StatDraft,
      ]),
    );
    return PLATFORM_VALUES.map(
      (p) => byPlatform.get(p) ?? emptyStat(p),
    ).filter((s) => initial.stats.some((r) => r.platform === s.platform) || s.isVisible);
  });

  const [brands, setBrands] = useState<BrandDraft[]>(
    initial.pastBrands.map((b) => ({
      name: b.name,
      linkUrl: b.linkUrl ?? '',
      logoUrl: b.logoUrl ?? '',
    })),
  );

  const [pkgs, setPkgs] = useState<PackageDraft[]>(
    initial.packages.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description ?? '',
      displayMode: p.displayMode,
      startingFromLabel: p.startingFromLabel ?? '',
      isActive: p.isActive,
    })),
  );

  const [noGo, setNoGo] = useState<NoGoDraft[]>(
    initial.noGo.map((n) => ({
      categoryId: n.categoryId,
      customLabel: n.customLabel ?? '',
      isPublic: n.isPublic,
    })),
  );

  const [visibility, setVisibility] = useState(initial.visibility);
  const [briefsEnabled, setBriefsEnabled] = useState(initial.briefsEnabled);

  function selectTab(next: EditorTab) {
    setTab(next);
    setMessage(null);
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', next);
    window.history.replaceState({}, '', url.toString());
  }

  async function api(
    path: string,
    method: string,
    body?: unknown,
  ): Promise<{ ok: boolean; message?: string }> {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return { ok: true };
    let message = 'Save failed.';
    try {
      const data = (await res.json()) as {
        error?: { message?: string };
      };
      if (data.error?.message) message = data.error.message;
    } catch {
      // ignore
    }
    return { ok: false, message };
  }

  function saveProfile() {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const book = bookMeFor
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const result = await api(`/api/creators/${initial.id}/profile`, 'PATCH', {
        displayName,
        bio: bio || null,
        photoUrl: photoUrl || null,
        locationLabel: locationLabel || null,
        bookMeFor: book,
      });
      if (!result.ok) {
        setError(result.message ?? 'Save failed.');
        return;
      }
      setMessage('Profile saved.');
      router.refresh();
    });
  }

  function saveStats() {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const payload = {
        stats: stats
          .filter((s) => s.isVisible || s.followerCount || s.profileUrl)
          .map((s) => ({
            platform: s.platform,
            isVisible: s.isVisible,
            followerCount: s.isVisible
              ? Number.parseInt(s.followerCount, 10)
              : null,
            profileUrl: s.profileUrl || null,
          })),
      };
      const result = await api(
        `/api/creators/${initial.id}/stats`,
        'PUT',
        payload,
      );
      if (!result.ok) {
        setError(result.message ?? 'Save failed.');
        return;
      }
      setMessage('Stats saved.');
      router.refresh();
    });
  }

  function saveBrands() {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const result = await api(
        `/api/creators/${initial.id}/past-brands`,
        'PUT',
        {
          pastBrands: brands
            .filter((b) => b.name.trim())
            .map((b, i) => ({
              name: b.name.trim(),
              linkUrl: b.linkUrl || null,
              logoUrl: b.logoUrl || null,
              sortOrder: i,
            })),
        },
      );
      if (!result.ok) {
        setError(result.message ?? 'Save failed.');
        return;
      }
      setMessage('Past brands saved.');
      router.refresh();
    });
  }

  function savePackages() {
    startTransition(async () => {
      setError(null);
      setMessage(null);

      for (const p of pkgs) {
        if (!p.title.trim()) continue;
        const body = {
          title: p.title.trim(),
          description: p.description || null,
          displayMode: p.displayMode,
          startingFromLabel:
            p.displayMode === 'starting_from'
              ? p.startingFromLabel || null
              : null,
          isActive: p.isActive,
        };
        if (p.id) {
          const result = await api(
            `/api/creators/${initial.id}/packages/${p.id}`,
            'PATCH',
            body,
          );
          if (!result.ok) {
            setError(result.message ?? 'Save failed.');
            return;
          }
        } else {
          const result = await api(
            `/api/creators/${initial.id}/packages`,
            'POST',
            body,
          );
          if (!result.ok) {
            setError(result.message ?? 'Save failed.');
            return;
          }
        }
      }

      setMessage('Packages saved.');
      router.refresh();
    });
  }

  function saveNoGo() {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const result = await api(`/api/creators/${initial.id}/no-go`, 'PUT', {
        entries: noGo
          .filter((n) => n.categoryId || n.customLabel.trim())
          .map((n) => ({
            categoryId: n.categoryId,
            customLabel: n.customLabel.trim() || null,
            isPublic: n.isPublic,
          })),
      });
      if (!result.ok) {
        setError(result.message ?? 'Save failed.');
        return;
      }
      setMessage('No-go list saved.');
      router.refresh();
    });
  }

  function saveSettings() {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      if (!isPlatformAdmin) {
        setError('Only a platform admin can change visibility.');
        return;
      }
      const result = await api(
        `/api/creators/${initial.id}/visibility`,
        'PATCH',
        { visibility, briefsEnabled },
      );
      if (!result.ok) {
        setError(result.message ?? 'Save failed.');
        return;
      }
      setMessage('Settings saved.');
      router.refresh();
    });
  }

  function addPlatform() {
    const used = new Set(stats.map((s) => s.platform));
    const next = PLATFORM_VALUES.find((p) => !used.has(p));
    if (!next) return;
    setStats((prev) => [...prev, emptyStat(next)]);
  }

  const initialStatDates = new Map(
    initial.stats.map((s) => [
      s.platform,
      s.statUpdatedAt ? formatDisplayDate(s.statUpdatedAt) : null,
    ]),
  );

  return (
    <div>
      {initial.hasStaleStats ? (
        <StaleStatsBanner
          creatorId={initial.id}
          staleAfterDays={staleAfterDays}
        />
      ) : null}

      <div
        role="tablist"
        aria-label="Page editor sections"
        className="flex flex-wrap gap-2 border-b border-[var(--dd-color-border)] pb-3"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`rounded-[var(--dd-radius-sm)] px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-[var(--dd-color-accent)] text-white'
                : 'bg-[var(--dd-color-surface)] text-[var(--dd-color-ink-soft)] hover:bg-[var(--dd-color-paper)]'
            }`}
            onClick={() => selectTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(message || error) && (
        <p
          role="status"
          className={`mt-4 text-sm ${error ? 'text-red-700' : 'text-[var(--dd-color-ink-soft)]'}`}
        >
          {error ?? message}
        </p>
      )}

      <div className="mt-6" role="tabpanel">
        {tab === 'profile' && (
          <div className="space-y-4">
            <Field label="Display name" htmlFor="displayName">
              <input
                id="displayName"
                className={inputClass}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </Field>
            <Field label="Bio" htmlFor="bio">
              <textarea
                id="bio"
                className={inputClass}
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </Field>
            <Field
              label="Photo"
              htmlFor="photoUrl"
              hint="Upload JPEG/PNG/WebP (max 2 MB) or paste a URL / path."
            >
              <input
                id="photoFile"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="block w-full text-sm text-[var(--dd-color-ink-soft)] file:mr-3 file:rounded-[var(--dd-radius-sm)] file:border-0 file:bg-[var(--dd-color-ink)] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[var(--dd-color-surface)]"
                disabled={pending || photoUploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  void (async () => {
                    setError(null);
                    setMessage(null);
                    setPhotoUploading(true);
                    try {
                      const prepared = await preparePhotoFile(file);
                      const signed = await fetch(
                        `/api/creators/${initial.id}/photo-upload`,
                        {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            contentType: prepared.contentType,
                            contentLength: prepared.blob.size,
                          }),
                        },
                      );
                      const signedJson = (await signed.json()) as {
                        ok?: boolean;
                        uploadUrl?: string;
                        publicUrl?: string;
                        headers?: { 'Content-Type'?: string };
                        error?: { message?: string };
                      };
                      if (!signed.ok || !signedJson.uploadUrl || !signedJson.publicUrl) {
                        setError(
                          signedJson.error?.message ??
                            'Photo upload is not available. Paste a URL instead.',
                        );
                        return;
                      }
                      const put = await fetch(signedJson.uploadUrl, {
                        method: 'PUT',
                        headers: {
                          'Content-Type':
                            signedJson.headers?.['Content-Type'] ??
                            prepared.contentType,
                        },
                        body: prepared.blob,
                      });
                      if (!put.ok) {
                        setError('Upload to storage failed. Try again or paste a URL.');
                        return;
                      }
                      setPhotoUrl(signedJson.publicUrl);
                      setMessage('Photo uploaded. Save profile to publish it.');
                    } catch {
                      setError('Photo upload failed. Paste a URL instead.');
                    } finally {
                      setPhotoUploading(false);
                    }
                  })();
                }}
              />
              <input
                id="photoUrl"
                className={`${inputClass} mt-2`}
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://… or /path"
                disabled={photoUploading}
              />
              {photoUploading ? (
                <p className="mt-1 text-xs text-[var(--dd-color-muted)]">
                  Uploading…
                </p>
              ) : null}
            </Field>
            <Field label="Location" htmlFor="location">
              <input
                id="location"
                className={inputClass}
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
              />
            </Field>
            <Field
              label="Book me for"
              htmlFor="bookMeFor"
              hint="Comma-separated tags."
            >
              <input
                id="bookMeFor"
                className={inputClass}
                value={bookMeFor}
                onChange={(e) => setBookMeFor(e.target.value)}
              />
            </Field>
            <EditorActions
              pending={pending}
              previewPath={initial.previewPath}
              onSave={saveProfile}
            />
          </div>
        )}

        {tab === 'stats' && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--dd-color-ink-soft)]">
              Tick &quot;Not visible&quot; when a number is unconfirmed or you
              do not want to show it. Saving sets last-updated to now.
            </p>
            <ul className="space-y-4">
              {stats.map((s, index) => (
                <li
                  key={s.platform}
                  className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-[var(--dd-color-ink)]">
                      {platformLabel(s.platform)}
                    </p>
                    <p className="text-xs text-[var(--dd-color-muted)]">
                      Last updated:{' '}
                      {initialStatDates.get(s.platform) ?? '—'}
                    </p>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="Followers" htmlFor={`followers-${s.platform}`}>
                      <input
                        id={`followers-${s.platform}`}
                        type="number"
                        min={0}
                        className={inputClass}
                        disabled={!s.isVisible}
                        value={s.isVisible ? s.followerCount : ''}
                        placeholder={s.isVisible ? '0' : 'Not visible'}
                        onChange={(e) => {
                          const value = e.target.value;
                          setStats((prev) =>
                            prev.map((row, i) =>
                              i === index
                                ? { ...row, followerCount: value }
                                : row,
                            ),
                          );
                        }}
                      />
                    </Field>
                    <Field
                      label="Profile URL"
                      htmlFor={`profile-${s.platform}`}
                    >
                      <input
                        id={`profile-${s.platform}`}
                        className={inputClass}
                        value={s.profileUrl}
                        onChange={(e) => {
                          const value = e.target.value;
                          setStats((prev) =>
                            prev.map((row, i) =>
                              i === index
                                ? { ...row, profileUrl: value }
                                : row,
                            ),
                          );
                        }}
                      />
                    </Field>
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-[var(--dd-color-ink)]">
                    <input
                      type="checkbox"
                      checked={!s.isVisible}
                      onChange={(e) => {
                        const notVisible = e.target.checked;
                        setStats((prev) =>
                          prev.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  isVisible: !notVisible,
                                  followerCount: notVisible
                                    ? ''
                                    : row.followerCount,
                                }
                              : row,
                          ),
                        );
                      }}
                    />
                    Not visible (unconfirmed / hide this number)
                  </label>
                </li>
              ))}
            </ul>
            {stats.length < PLATFORM_VALUES.length ? (
              <Button type="button" variant="outline" size="sm" onClick={addPlatform}>
                + Add platform
              </Button>
            ) : null}
            <EditorActions
              pending={pending}
              previewPath={initial.previewPath}
              onSave={saveStats}
            />
          </div>
        )}

        {tab === 'past-brands' && (
          <div className="space-y-4">
            {brands.map((b, index) => (
              <div
                key={index}
                className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4 space-y-3"
              >
                <Field label="Brand name" htmlFor={`brand-name-${index}`}>
                  <input
                    id={`brand-name-${index}`}
                    className={inputClass}
                    value={b.name}
                    onChange={(e) => {
                      const value = e.target.value;
                      setBrands((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, name: value } : row,
                        ),
                      );
                    }}
                  />
                </Field>
                <Field label="Link URL" htmlFor={`brand-link-${index}`}>
                  <input
                    id={`brand-link-${index}`}
                    className={inputClass}
                    value={b.linkUrl}
                    onChange={(e) => {
                      const value = e.target.value;
                      setBrands((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, linkUrl: value } : row,
                        ),
                      );
                    }}
                  />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setBrands((prev) => prev.filter((_, i) => i !== index))
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setBrands((prev) => [
                  ...prev,
                  { name: '', linkUrl: '', logoUrl: '' },
                ])
              }
            >
              + Add brand
            </Button>
            <EditorActions
              pending={pending}
              previewPath={initial.previewPath}
              onSave={saveBrands}
            />
          </div>
        )}

        {tab === 'packages' && (
          <div className="space-y-4">
            {pkgs.map((p, index) => (
              <div
                key={p.id ?? `new-${index}`}
                className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4 space-y-3"
              >
                <Field label="Title" htmlFor={`pkg-title-${index}`}>
                  <input
                    id={`pkg-title-${index}`}
                    className={inputClass}
                    value={p.title}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPkgs((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, title: value } : row,
                        ),
                      );
                    }}
                  />
                </Field>
                <Field label="Description" htmlFor={`pkg-desc-${index}`}>
                  <textarea
                    id={`pkg-desc-${index}`}
                    className={inputClass}
                    rows={2}
                    value={p.description}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPkgs((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, description: value } : row,
                        ),
                      );
                    }}
                  />
                </Field>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-[var(--dd-color-ink)]">
                    Show
                  </legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={`display-${index}`}
                      checked={p.displayMode === 'starting_from'}
                      onChange={() =>
                        setPkgs((prev) =>
                          prev.map((row, i) =>
                            i === index
                              ? { ...row, displayMode: 'starting_from' }
                              : row,
                          ),
                        )
                      }
                    />
                    Starting from
                  </label>
                  {p.displayMode === 'starting_from' ? (
                    <input
                      className={inputClass}
                      value={p.startingFromLabel}
                      placeholder="AUD 1,500"
                      onChange={(e) => {
                        const value = e.target.value;
                        setPkgs((prev) =>
                          prev.map((row, i) =>
                            i === index
                              ? { ...row, startingFromLabel: value }
                              : row,
                          ),
                        );
                      }}
                    />
                  ) : null}
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={`display-${index}`}
                      checked={p.displayMode === 'request_quote'}
                      onChange={() =>
                        setPkgs((prev) =>
                          prev.map((row, i) =>
                            i === index
                              ? { ...row, displayMode: 'request_quote' }
                              : row,
                          ),
                        )
                      }
                    />
                    Request a quote
                  </label>
                </fieldset>
                {p.id ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      startTransition(async () => {
                        const result = await api(
                          `/api/creators/${initial.id}/packages/${p.id}`,
                          'DELETE',
                        );
                        if (!result.ok) {
                          setError(result.message ?? 'Delete failed.');
                          return;
                        }
                        setPkgs((prev) => prev.filter((_, i) => i !== index));
                        setMessage('Package removed.');
                        router.refresh();
                      });
                    }}
                  >
                    Delete package
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setPkgs((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setPkgs((prev) => [
                  ...prev,
                  {
                    title: '',
                    description: '',
                    displayMode: 'request_quote',
                    startingFromLabel: '',
                    isActive: true,
                  },
                ])
              }
            >
              + Add package
            </Button>
            <EditorActions
              pending={pending}
              previewPath={initial.previewPath}
              onSave={savePackages}
            />
          </div>
        )}

        {tab === 'no-go' && (
          <div className="space-y-4">
            <ul className="flex flex-wrap gap-2">
              {noGo.map((n, index) => {
                const label =
                  n.customLabel ||
                  initial.catalogCategories.find((c) => c.id === n.categoryId)
                    ?.label ||
                  'Custom';
                return (
                  <li
                    key={`${n.categoryId ?? 'custom'}-${index}`}
                    className="inline-flex items-center gap-2 rounded-[var(--dd-radius-sm)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-1.5 text-sm"
                  >
                    {label}
                    <button
                      type="button"
                      aria-label={`Remove ${label}`}
                      className="text-[var(--dd-color-muted)] hover:text-[var(--dd-color-ink)]"
                      onClick={() =>
                        setNoGo((prev) => prev.filter((_, i) => i !== index))
                      }
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
            <Field label="Add catalog category" htmlFor="add-category">
              <select
                id="add-category"
                className={inputClass}
                defaultValue=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) return;
                  if (noGo.some((n) => n.categoryId === id)) return;
                  setNoGo((prev) => [
                    ...prev,
                    { categoryId: id, customLabel: '', isPublic: true },
                  ]);
                  e.target.value = '';
                }}
              >
                <option value="">Select…</option>
                {initial.catalogCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Add custom no-go" htmlFor="custom-nogo">
              <div className="flex gap-2">
                <input
                  id="custom-nogo"
                  className={inputClass}
                  placeholder="Custom label"
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    const value = (e.target as HTMLInputElement).value.trim();
                    if (!value) return;
                    setNoGo((prev) => [
                      ...prev,
                      {
                        categoryId: null,
                        customLabel: value,
                        isPublic: true,
                      },
                    ]);
                    (e.target as HTMLInputElement).value = '';
                  }}
                />
              </div>
            </Field>
            <EditorActions
              pending={pending}
              previewPath={initial.previewPath}
              onSave={saveNoGo}
            />
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--dd-color-ink-soft)]">
              Handle: @{initial.handle} (handle changes are admin-only after
              publishing). Consent: {initial.consentStatus}.
            </p>
            <Field label="Page visibility" htmlFor="visibility">
              <select
                id="visibility"
                className={inputClass}
                value={visibility}
                disabled={!isPlatformAdmin || initial.visibility === 'demo_private' && !isPlatformAdmin}
                onChange={(e) => setVisibility(e.target.value)}
              >
                <option value="draft">draft</option>
                <option value="demo_private">demo_private</option>
                <option value="live">live</option>
                <option value="unlisted">unlisted</option>
              </select>
            </Field>
            {!isPlatformAdmin ? (
              <p className="text-sm text-[var(--dd-color-ink-soft)]">
                Visibility is read-only
                {initial.visibility === 'demo_private'
                  ? ' for demo pages (platform admin controls demo/consent)'
                  : ' for creators'}
                .
              </p>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={briefsEnabled}
                disabled={
                  !isPlatformAdmin || visibility === 'demo_private'
                }
                onChange={(e) => setBriefsEnabled(e.target.checked)}
              />
              Briefs enabled
            </label>
            {isPlatformAdmin ? (
              <EditorActions
                pending={pending}
                previewPath={initial.previewPath}
                onSave={saveSettings}
              />
            ) : (
              <div className="flex justify-end">
                <Link
                  href={initial.previewPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 text-sm font-medium hover:bg-[var(--dd-color-paper)]"
                >
                  Preview
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const inputClass =
  'w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm text-[var(--dd-color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dd-color-accent)]';

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-sm font-medium text-[var(--dd-color-ink)]"
      >
        {label}
      </label>
      {children}
      {hint ? (
        <p className="mt-1 text-xs text-[var(--dd-color-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

function EditorActions({
  pending,
  previewPath,
  onSave,
}: {
  pending: boolean;
  previewPath: string;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-3 pt-2">
      <Link
        href={previewPath}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-10 items-center justify-center rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 text-sm font-medium hover:bg-[var(--dd-color-paper)]"
      >
        Preview
      </Link>
      <Button type="button" disabled={pending} onClick={onSave}>
        {pending ? 'Saving…' : 'Save'}
      </Button>
    </div>
  );
}

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_PHOTO_EDGE = 1280;

/**
 * Browser-side resize/compress when easy (canvas). Falls back to original blob
 * when the type is already small enough or canvas is unavailable.
 */
async function preparePhotoFile(
  file: File,
): Promise<{ blob: Blob; contentType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowed.has(file.type)) {
    throw new Error('invalid_type');
  }
  const contentType = file.type as 'image/jpeg' | 'image/png' | 'image/webp';

  if (file.size <= MAX_PHOTO_BYTES && typeof createImageBitmap !== 'function') {
    return { blob: file, contentType };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      if (file.size > MAX_PHOTO_BYTES) throw new Error('too_large');
      return { blob: file, contentType };
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const mime = contentType === 'image/png' ? 'image/png' : 'image/jpeg';
    const quality = mime === 'image/jpeg' ? 0.85 : undefined;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, quality),
    );
    if (!blob) {
      if (file.size > MAX_PHOTO_BYTES) throw new Error('too_large');
      return { blob: file, contentType };
    }
    if (blob.size > MAX_PHOTO_BYTES) throw new Error('too_large');
    return {
      blob,
      contentType: mime === 'image/png' ? 'image/png' : 'image/jpeg',
    };
  } catch (err) {
    if (file.size > MAX_PHOTO_BYTES) throw err instanceof Error ? err : new Error('too_large');
    return { blob: file, contentType };
  }
}
