/**
 * Friendly public-path UI when Postgres schema lags the app (missing column).
 * Avoids uncaught Server Component errors (React #441).
 */
export function SchemaUnavailableNotice({
  title = 'Page temporarily unavailable',
}: {
  title?: string;
}) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-16 sm:px-6">
      <h1 className="font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        {title}
      </h1>
      <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
        This creator page could not load because the database schema is out of
        date. Please try again shortly.
      </p>
    </main>
  );
}
