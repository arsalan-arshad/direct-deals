import { describe, expect, it } from 'vitest';

import { screeningResultSchema } from './schema';
import {
  SCREENING_RESULT_EXAMPLE,
  screeningResultJsonSchema,
  screeningResultSchemaPromptBlock,
} from './schema-json';

describe('screeningResultJsonSchema', () => {
  it('example passes screeningResultSchema', () => {
    const parsed = screeningResultSchema.safeParse(SCREENING_RESULT_EXAMPLE);
    expect(parsed.success).toBe(true);
  });

  it('exposes every parts and checks key in JSON Schema', () => {
    const schema = screeningResultJsonSchema();
    expect(schema).not.toHaveProperty('$schema');
    expect(schema.type).toBe('object');
    const props = schema.properties as Record<string, unknown>;
    expect(props).toHaveProperty('parts');
    expect(props).toHaveProperty('checks');
    const parts = (props.parts as { properties: Record<string, unknown> }).properties;
    expect(Object.keys(parts).sort()).toEqual(
      ['brand_legitimacy', 'brief_clarity', 'budget_fit', 'fit_with_creator'].sort(),
    );
    const checks = (props.checks as { properties: Record<string, unknown> }).properties;
    expect(Object.keys(checks).sort()).toEqual(
      ['brand_legitimacy', 'budget_fit', 'no_go_conflict'].sort(),
    );
  });

  it('prompt block includes schema and compact example', () => {
    const block = screeningResultSchemaPromptBlock();
    expect(block).toMatch(/brand_legitimacy/);
    expect(block).toMatch(/no_go_conflict/);
    expect(block).toMatch(/"score":82/);
  });
});
