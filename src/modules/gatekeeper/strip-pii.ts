/**
 * Strip emails / phone numbers from brief free text before LLM prompts.
 * Domain module: no Next.js imports.
 */

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
/** International / US-ish phone patterns (conservative). */
const PHONE_RE =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:\s*(?:ext|x)\.?\s*\d+)?/gi;

export function stripEmailsAndPhones(text: string | null | undefined): string | null {
  if (text == null) return null;
  let out = text.replace(EMAIL_RE, '[redacted-email]');
  out = out.replace(PHONE_RE, (match) => {
    // Avoid redacting short numeric IDs / years: require ≥7 digits.
    const digits = match.replace(/\D/g, '');
    if (digits.length < 7) return match;
    return '[redacted-phone]';
  });
  return out;
}
