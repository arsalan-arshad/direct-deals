import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

// Prefer .env.local for local migrate/generate; fall back to .env.
loadEnv({ path: '.env.local' });
loadEnv();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required for drizzle-kit. Copy .env.example to .env.local and set it.',
  );
}

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl,
  },
  strict: true,
  verbose: true,
});
