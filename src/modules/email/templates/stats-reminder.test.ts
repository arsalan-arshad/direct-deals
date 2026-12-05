import { describe, expect, it } from 'vitest';

import {
  statsReminderHtml,
  statsReminderSubject,
  statsReminderText,
} from './stats-reminder';

const params = {
  recipientName: 'Alex',
  creatorDisplayName: 'Alex Sample',
  oldestStatDate: '1 Oct 2026',
  editorStatsUrl:
    'http://localhost:3000/dashboard/creators/c1/edit?tab=stats',
};

describe('stats reminder template (E9)', () => {
  it('renders subject and text with placeholders', () => {
    expect(statsReminderSubject()).toBe('Update your stats on Direct Deals');
    const text = statsReminderText(params);
    expect(text).toContain('Alex Sample');
    expect(text).toContain('1 Oct 2026');
    expect(text).toContain(params.editorStatsUrl);
    expect(text).not.toMatch(/@/);
  });

  it('escapes HTML dynamic values', () => {
    const html = statsReminderHtml({
      ...params,
      creatorDisplayName: '<script>x</script>',
    });
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(html).not.toContain('<script>x</script>');
  });
});
