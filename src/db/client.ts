import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import * as schema from './schema';

export type Database = ReturnType<typeof createDb>;

/**
 * Create a Drizzle client bound to DATABASE_URL.
 * Callers must close the underlying postgres connection when done (scripts),
 * or reuse a process-wide singleton in long-lived server runtimes.
 */
export function createDb(connectionString: string) {
  const client = postgres(connectionString, {
    // Railway / managed Postgres often require SSL; local Docker usually does not.
    // postgres.js negotiates from the URL (`?sslmode=require`) when present.
    max: 10,
  });
  const db = drizzle(client, { schema });
  return { db, client };
}

let singleton: Database | undefined;

/** Process-wide DB for the Next.js server. Requires DATABASE_URL. */
export function getDb(): Database['db'] {
  if (singleton) return singleton.db;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }
  singleton = createDb(url);
  return singleton.db;
}
