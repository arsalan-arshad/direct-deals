import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

describe('currency migrations', () => {
  const root = join(process.cwd(), 'src/db/migrations');

  it('0002 adds creators.currency idempotently without data UPDATEs', () => {
    const sql = readFileSync(join(root, '0002_lying_baron_zemo.sql'), 'utf8');
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS\s+"currency"/i);
    expect(sql).not.toMatch(/UPDATE\s+"creators"/i);
    expect(sql).not.toMatch(/alexsample/i);
  });

  it('0003 holds idempotent @alexsample content updates', () => {
    const sql = readFileSync(join(root, '0003_alexsample_polish.sql'), 'utf8');
    expect(sql).toMatch(/WHERE "handle" = 'alexsample'/);
    expect(sql).toMatch(/Half-day event appearance/);
    expect(sql).toMatch(/3-month brand retainer/);
    expect(sql).not.toMatch(/ADD COLUMN/i);
  });

  it('0004 dedupes past brands via delete+insert and adds provider_error_code', () => {
    const sql = readFileSync(
      join(root, '0004_past_brands_email_error.sql'),
      'utf8',
    );
    expect(sql).toMatch(
      /ADD COLUMN IF NOT EXISTS\s+"provider_error_code"/i,
    );
    expect(sql).toMatch(/DELETE FROM "past_brands"/i);
    expect(sql).toMatch(/Harbour Swim Co/);
    expect(sql).toMatch(/North Shore Studio/);
    expect(sql).not.toMatch(/Example Tea Co/);
  });
});
