/**
 * Classify Postgres / Drizzle query failures without logging PII or SQL text.
 */

function collectMessages(error: unknown): string[] {
  const messages: string[] = [];
  let current: unknown = error;
  const seen = new Set<unknown>();
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    if ('message' in current && typeof current.message === 'string') {
      messages.push(current.message);
    }
    if ('code' in current && typeof current.code === 'string') {
      messages.push(`code:${current.code}`);
    }
    current =
      'cause' in current ? (current as { cause?: unknown }).cause : undefined;
  }
  return messages;
}

/**
 * True when Postgres rejected a query because a column (or similar relation
 * object) is missing — typical of an unapplied Drizzle migration.
 * Postgres undefined_column = 42703; undefined_table = 42P01.
 */
export function isMissingSchemaObjectError(error: unknown): boolean {
  const messages = collectMessages(error);
  if (messages.some((m) => m === 'code:42703' || m === 'code:42P01')) {
    return true;
  }
  const joined = messages.join('\n').toLowerCase();
  return (
    joined.includes('does not exist') &&
    (joined.includes('column') || joined.includes('relation'))
  );
}
