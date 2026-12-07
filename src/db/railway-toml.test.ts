import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Railway's config-as-code schema uses deploy.preDeployCommand (not the
 * obsolete releaseCommand alias). If this regresses, migration 0001-style
 * deploys ship code that queries columns the DB never gained.
 */
describe('railway.toml pre-deploy migrate', () => {
  const toml = readFileSync(join(process.cwd(), 'railway.toml'), 'utf8');

  it('runs pnpm db:migrate via preDeployCommand', () => {
    expect(toml).toMatch(/preDeployCommand\s*=\s*\[["']pnpm db:migrate["']\]/);
    expect(toml).not.toMatch(/^\s*releaseCommand\s*=/m);
  });
});
