import { describe, expect, it } from 'vitest';

import { isMissingSchemaObjectError } from './pg-errors';

describe('isMissingSchemaObjectError', () => {
  it('detects Postgres undefined_column (42703) on the cause', () => {
    const err = Object.assign(new Error('Failed query: select "niche"'), {
      cause: Object.assign(new Error('column "niche" does not exist'), {
        code: '42703',
      }),
    });
    expect(isMissingSchemaObjectError(err)).toBe(true);
  });

  it('detects undefined_table (42P01)', () => {
    const err = Object.assign(new Error('Failed query'), {
      cause: { message: 'relation "creators" does not exist', code: '42P01' },
    });
    expect(isMissingSchemaObjectError(err)).toBe(true);
  });

  it('ignores unrelated failures', () => {
    expect(isMissingSchemaObjectError(new Error('connection refused'))).toBe(
      false,
    );
    expect(
      isMissingSchemaObjectError(
        Object.assign(new Error('Failed query'), {
          cause: { message: 'deadlock detected', code: '40P01' },
        }),
      ),
    ).toBe(false);
    expect(isMissingSchemaObjectError(null)).toBe(false);
  });
});
