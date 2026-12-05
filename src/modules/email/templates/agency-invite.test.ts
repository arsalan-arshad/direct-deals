import { describe, expect, it } from 'vitest';

import {
  agencyInviteHtml,
  agencyInviteSubject,
  agencyInviteText,
} from './agency-invite';

describe('agency invite template (E10)', () => {
  const params = {
    inviterName: 'Sam Admin',
    agencyName: 'Sample Talent',
    inviteUrl: 'https://deals.example/login',
  };

  it('builds subject from inviter and agency', () => {
    expect(agencyInviteSubject(params.inviterName, params.agencyName)).toBe(
      'Sam Admin invited you to Sample Talent on Direct Deals',
    );
  });

  it('renders plain text with invite URL', () => {
    const text = agencyInviteText(params);
    expect(text).toContain('Sam Admin invited you to join Sample Talent');
    expect(text).toContain(params.inviteUrl);
    expect(text).toContain('Direct Deals');
  });

  it('escapes HTML entities in dynamic fields', () => {
    const html = agencyInviteHtml({
      inviterName: 'A <script>B',
      agencyName: 'Talent & Co',
      inviteUrl: 'https://deals.example/login?x=1&y=2',
    });
    expect(html).toContain('A &lt;script&gt;B');
    expect(html).toContain('Talent &amp; Co');
    expect(html).not.toContain('<script>');
  });
});
