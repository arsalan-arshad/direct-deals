import { describe, expect, it } from 'vitest';

import {
  briefDecisionSchema,
  briefNoteSchema,
  briefsListQuerySchema,
} from './dashboard-schema';

describe('briefDecisionSchema', () => {
  it('accepts accepted without decline reason', () => {
    expect(briefDecisionSchema.parse({ decision: 'accepted' })).toEqual({
      decision: 'accepted',
    });
  });

  it('accepts declined with optional category', () => {
    expect(
      briefDecisionSchema.parse({
        decision: 'declined',
        declineReasonCategory: 'not_a_fit',
      }),
    ).toMatchObject({ decision: 'declined' });
    expect(briefDecisionSchema.parse({ decision: 'declined' })).toEqual({
      decision: 'declined',
    });
  });

  it('rejects decline reason on accept', () => {
    const r = briefDecisionSchema.safeParse({
      decision: 'accepted',
      declineReasonCategory: 'other',
    });
    expect(r.success).toBe(false);
  });
});

describe('briefNoteSchema / briefsListQuerySchema', () => {
  it('caps note length', () => {
    expect(briefNoteSchema.safeParse({ internalNote: 'x'.repeat(4001) }).success).toBe(
      false,
    );
  });

  it('defaults list filters', () => {
    expect(briefsListQuerySchema.parse({})).toEqual({
      status: 'new',
      sort: 'newest',
    });
  });
});
