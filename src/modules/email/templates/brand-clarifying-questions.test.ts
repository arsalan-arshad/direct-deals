import { describe, expect, it } from 'vitest';

import {
  brandClarifyingQuestionsHtml,
  brandClarifyingQuestionsSubject,
  brandClarifyingQuestionsText,
} from './brand-clarifying-questions';

describe('brand clarifying questions template', () => {
  it('includes questions and clarify URL without scores', () => {
    const params = {
      contactName: 'Sam',
      creatorDisplayName: 'Alex Sample',
      questions: ['Which package?', 'Budget range?'],
      clarifyUrl: 'https://example.com/clarify/tok',
    };
    const text = brandClarifyingQuestionsText(params);
    expect(brandClarifyingQuestionsSubject('Alex Sample')).toContain('Alex Sample');
    expect(text).toContain('Which package?');
    expect(text).toContain('https://example.com/clarify/tok');
    expect(text.toLowerCase()).not.toContain('score');
    const html = brandClarifyingQuestionsHtml(params);
    expect(html).toContain('<ol ');
    expect(html).toContain('Which package?');
    expect(html).toContain('Answer questions');
    expect(html).toContain('https://example.com/clarify/tok');
  });
});
