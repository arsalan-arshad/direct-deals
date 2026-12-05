import posthog from 'posthog-js';

/**
 * Client-side PostHog init (Next.js instrumentation-client).
 * No-ops when NEXT_PUBLIC_POSTHOG_KEY is unset (local/CI).
 * Dated defaults enable App Router history-change pageviews.
 * Session replay stays off until a privacy review for pilot traffic.
 */
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (key) {
  posthog.init(key, {
    api_host: host || 'https://us.i.posthog.com',
    defaults: '2025-05-24',
    person_profiles: 'identified_only',
    disable_session_recording: true,
  });
}
