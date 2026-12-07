'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import type { BudgetRangeOption } from '@/src/modules/briefs';
import { maskEmail } from '@/src/modules/email/mask-email';

export type BriefFormPackage = {
  id: string;
  title: string;
  priceLabel: string;
};

export type BriefFormProps = {
  handle: string;
  displayName: string;
  agencyName: string | null;
  packages: BriefFormPackage[];
  budgetRanges: BudgetRangeOption[];
  /** Pre-selected package id from `?package=` (server). Soft-nav also reads the query client-side. */
  initialPackageId: string | null;
};

type FieldErrors = Partial<Record<string, string>>;

type ConfirmationState = {
  contactName: string;
  contactEmail: string;
  statusToken: string;
};

function resolvePackageValue(
  candidate: string | null | undefined,
  packages: BriefFormPackage[],
): string {
  if (candidate && packages.some((pkg) => pkg.id === candidate)) {
    return candidate;
  }
  return 'not_sure';
}

export function BriefForm({
  handle,
  displayName,
  agencyName,
  packages,
  budgetRanges,
  initialPackageId,
}: BriefFormProps) {
  const searchParams = useSearchParams();
  // Prefer live query on soft-nav; fall back to SSR prop (docs/SCREENS.md S2 → S4).
  const packageFromQuery = searchParams.get('package');
  const resolvedPackageValue = resolvePackageValue(
    packageFromQuery ?? initialPackageId,
    packages,
  );

  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(null);
  const [packageValue, setPackageValue] = useState(resolvedPackageValue);
  const [seenPackageValue, setSeenPackageValue] = useState(resolvedPackageValue);
  // Adjust during render when ?package= (or SSR initial) changes — remount-safe soft-nav.
  if (resolvedPackageValue !== seenPackageValue) {
    setSeenPackageValue(resolvedPackageValue);
    setPackageValue(resolvedPackageValue);
  }

  const consentLabel = agencyName
    ? `I agree my details are shared with ${displayName} and ${agencyName} if the brief is accepted.`
    : `I agree my details are shared with ${displayName} if the brief is accepted.`;

  if (confirmation) {
    const statusHref = `/brief-status/${encodeURIComponent(confirmation.statusToken)}`;
    return (
      <div className="mt-8">
        <p className="text-sm font-medium text-[var(--dd-color-accent)]" role="status">
          ✓ Your brief is under review
        </p>
        <h1 className="mt-2 font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          Thanks, {confirmation.contactName}
        </h1>
        <p className="mt-3 text-[var(--dd-color-ink-soft)]">
          We&apos;ve sent a confirmation to {maskEmail(confirmation.contactEmail)}.
        </p>
        <p className="mt-3 text-[var(--dd-color-ink-soft)]">
          Gatekeeper may email you 1–2 short questions to help {displayName} decide.
        </p>
        <Link
          href={statusHref}
          className="mt-8 inline-flex h-10 items-center justify-center rounded-[var(--dd-radius-md)] bg-[var(--dd-color-accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--dd-color-accent-hover)]"
        >
          Check brief status
        </Link>
        <p className="mt-4 text-sm text-[var(--dd-color-muted)]">
          <Link href={`/@${handle}`} className="underline-offset-2 hover:underline">
            ← Back to {displayName}
          </Link>
        </p>
      </div>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrors({});

    const form = event.currentTarget;
    const data = new FormData(form);

    const packageRaw = String(data.get('packageId') ?? '');
    const payload = {
      creatorHandle: handle,
      brandName: String(data.get('brandName') ?? ''),
      brandWebsiteUrl: String(data.get('brandWebsiteUrl') ?? ''),
      contactName: String(data.get('contactName') ?? ''),
      contactEmail: String(data.get('contactEmail') ?? ''),
      packageId: packageRaw === '' || packageRaw === 'not_sure' ? null : packageRaw,
      campaignStart: String(data.get('campaignStart') ?? '') || null,
      campaignEnd: String(data.get('campaignEnd') ?? '') || null,
      campaignFlexible: data.get('campaignFlexible') === 'on',
      budgetRange: String(data.get('budgetRange') ?? ''),
      productUrl: String(data.get('productUrl') ?? '') || null,
      message: String(data.get('message') ?? '') || null,
      consentShareContact: data.get('consentShareContact') === 'on' ? true : false,
      company: String(data.get('company') ?? ''),
    };

    const clientErrors: FieldErrors = {};
    if (!payload.brandName.trim()) clientErrors.brandName = 'Required';
    if (!payload.brandWebsiteUrl.trim()) clientErrors.brandWebsiteUrl = 'Required';
    if (!payload.contactName.trim()) clientErrors.contactName = 'Required';
    if (!payload.contactEmail.trim()) clientErrors.contactEmail = 'Required';
    if (!payload.budgetRange) clientErrors.budgetRange = 'Required';
    if (payload.consentShareContact !== true) {
      clientErrors.consentShareContact = 'Consent is required';
    }
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setPending(true);
    try {
      const res = await fetch('/api/briefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          json &&
          typeof json === 'object' &&
          'error' in json &&
          json.error &&
          typeof json.error === 'object' &&
          'message' in json.error &&
          typeof (json.error as { message: unknown }).message === 'string'
            ? (json.error as { message: string }).message
            : 'Could not submit your brief. Try again.';
        setFormError(message);
        return;
      }
      const statusToken =
        json &&
        typeof json === 'object' &&
        'statusToken' in json &&
        typeof (json as { statusToken: unknown }).statusToken === 'string'
          ? (json as { statusToken: string }).statusToken
          : null;
      if (!statusToken) {
        setFormError('Could not submit your brief. Try again.');
        return;
      }
      setConfirmation({
        contactName: payload.contactName.trim(),
        contactEmail: payload.contactEmail.trim(),
        statusToken,
      });
    } catch {
      setFormError('Could not submit your brief. Try again.');
    } finally {
      setPending(false);
    }
  }

  const fieldClass =
    'mt-1 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm text-[var(--dd-color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--dd-color-accent)]';
  const labelClass = 'block text-sm font-medium text-[var(--dd-color-ink)]';
  const errorClass = 'mt-1 text-sm text-red-700';

  return (
    <form className="mt-8 space-y-5" onSubmit={onSubmit} noValidate>
      <div>
        <label className={labelClass} htmlFor="brandName">
          Brand name <span aria-hidden="true">*</span>
        </label>
        <input
          id="brandName"
          name="brandName"
          type="text"
          autoComplete="organization"
          required
          maxLength={200}
          className={fieldClass}
          aria-invalid={Boolean(errors.brandName)}
          aria-describedby={errors.brandName ? 'brandName-error' : undefined}
        />
        {errors.brandName ? (
          <p id="brandName-error" className={errorClass}>
            {errors.brandName}
          </p>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="brandWebsiteUrl">
          Brand website <span aria-hidden="true">*</span>
        </label>
        <input
          id="brandWebsiteUrl"
          name="brandWebsiteUrl"
          type="url"
          inputMode="url"
          placeholder="https://"
          required
          maxLength={2000}
          className={fieldClass}
          aria-invalid={Boolean(errors.brandWebsiteUrl)}
          aria-describedby={errors.brandWebsiteUrl ? 'brandWebsiteUrl-error' : undefined}
        />
        {errors.brandWebsiteUrl ? (
          <p id="brandWebsiteUrl-error" className={errorClass}>
            {errors.brandWebsiteUrl}
          </p>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="contactName">
          Your name <span aria-hidden="true">*</span>
        </label>
        <input
          id="contactName"
          name="contactName"
          type="text"
          autoComplete="name"
          required
          maxLength={120}
          className={fieldClass}
          aria-invalid={Boolean(errors.contactName)}
          aria-describedby={errors.contactName ? 'contactName-error' : undefined}
        />
        {errors.contactName ? (
          <p id="contactName-error" className={errorClass}>
            {errors.contactName}
          </p>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="contactEmail">
          Work email <span aria-hidden="true">*</span>
        </label>
        <input
          id="contactEmail"
          name="contactEmail"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
          className={fieldClass}
          aria-invalid={Boolean(errors.contactEmail)}
          aria-describedby={errors.contactEmail ? 'contactEmail-error' : undefined}
        />
        {errors.contactEmail ? (
          <p id="contactEmail-error" className={errorClass}>
            {errors.contactEmail}
          </p>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="packageId">
          Package
        </label>
        <select
          id="packageId"
          name="packageId"
          className={fieldClass}
          value={packageValue}
          onChange={(event) => setPackageValue(event.target.value)}
        >
          <option value="not_sure">Not sure</option>
          {packages.map((pkg) => (
            <option key={pkg.id} value={pkg.id}>
              {pkg.title} — {pkg.priceLabel}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className={labelClass}>Campaign dates</legend>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="sr-only" htmlFor="campaignStart">
              Start date
            </label>
            <input
              id="campaignStart"
              name="campaignStart"
              type="date"
              className={fieldClass}
            />
          </div>
          <div>
            <label className="sr-only" htmlFor="campaignEnd">
              End date
            </label>
            <input id="campaignEnd" name="campaignEnd" type="date" className={fieldClass} />
          </div>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-[var(--dd-color-ink)]">
          <input
            type="checkbox"
            name="campaignFlexible"
            className="h-4 w-4 rounded border-[var(--dd-color-border)]"
          />
          Flexible
        </label>
      </fieldset>

      <div>
        <label className={labelClass} htmlFor="budgetRange">
          Budget range <span aria-hidden="true">*</span>
        </label>
        <select
          id="budgetRange"
          name="budgetRange"
          required
          className={fieldClass}
          defaultValue=""
          aria-invalid={Boolean(errors.budgetRange)}
          aria-describedby={errors.budgetRange ? 'budgetRange-error' : undefined}
        >
          <option value="" disabled>
            Select a range
          </option>
          {budgetRanges.map((range) => (
            <option key={range.value} value={range.value}>
              {range.label}
            </option>
          ))}
        </select>
        {errors.budgetRange ? (
          <p id="budgetRange-error" className={errorClass}>
            {errors.budgetRange}
          </p>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="productUrl">
          Product link
        </label>
        <input
          id="productUrl"
          name="productUrl"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={2000}
          className={fieldClass}
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="message">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          maxLength={2000}
          className={fieldClass}
        />
      </div>

      {/* Honeypot: neutral name, hidden from a11y tree, not focusable. */}
      <div
        aria-hidden="true"
        inert
        className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
      >
        <label htmlFor="company">Company</label>
        <input
          id="company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div>
        <label className="flex items-start gap-2 text-sm text-[var(--dd-color-ink)]">
          <input
            type="checkbox"
            name="consentShareContact"
            required
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--dd-color-border)]"
            aria-invalid={Boolean(errors.consentShareContact)}
            aria-describedby={
              errors.consentShareContact ? 'consentShareContact-error' : undefined
            }
          />
          <span>
            {consentLabel} <span aria-hidden="true">*</span>
          </span>
        </label>
        <p className="mt-2 text-xs text-[var(--dd-color-muted)]">
          See our{' '}
          <Link href="/privacy" className="underline-offset-2 hover:underline">
            Privacy
          </Link>{' '}
          and{' '}
          <Link href="/terms" className="underline-offset-2 hover:underline">
            Terms
          </Link>
          .
        </p>
        {errors.consentShareContact ? (
          <p id="consentShareContact-error" className={errorClass}>
            {errors.consentShareContact}
          </p>
        ) : null}
      </div>

      {formError ? (
        <p className={errorClass} role="alert">
          {formError}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? 'Submitting…' : 'Submit brief'}
      </Button>

      <p className="text-sm text-[var(--dd-color-muted)]">
        We&apos;ll email you updates about this brief. We only share your contact details with{' '}
        {displayName}
        {agencyName ? ` and ${agencyName}` : ''} if they accept.
      </p>
    </form>
  );
}
