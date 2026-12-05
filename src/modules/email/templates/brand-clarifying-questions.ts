/**
 * E3 — Brand: clarifying questions (docs/EMAILS.md).
 * Domain module: no Next.js imports.
 */

export type BrandClarifyingQuestionsParams = {
  contactName: string;
  creatorDisplayName: string;
  questions: string[];
  clarifyUrl: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function brandClarifyingQuestionsSubject(creatorDisplayName: string): string {
  return `A couple of quick questions about your brief to ${creatorDisplayName}`;
}

export function brandClarifyingQuestionsText(
  params: BrandClarifyingQuestionsParams,
): string {
  const { contactName, creatorDisplayName, questions, clarifyUrl } = params;
  const count = questions.length;
  const listed = questions
    .map((q, i) => `${i + 1}. ${q}`)
    .join('\n');
  return `Hi ${contactName},

Thanks again for your brief to ${creatorDisplayName}. To help them review it, could you answer
${count} short question(s)?

${listed}

Answer here (link valid for 7 days):
${clarifyUrl}

Direct Deals
`;
}

export function brandClarifyingQuestionsHtml(
  params: BrandClarifyingQuestionsParams,
): string {
  const contactName = escapeHtml(params.contactName);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  const clarifyUrl = escapeHtml(params.clarifyUrl);
  const count = params.questions.length;
  const listItems = params.questions
    .map((q) => `<li>${escapeHtml(q)}</li>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${contactName},</p>
  <p>Thanks again for your brief to ${creatorDisplayName}. To help them review it, could you answer
  ${count} short question(s)?</p>
  <ol>${listItems}</ol>
  <p>Answer here (link valid for 7 days):<br />
  <a href="${clarifyUrl}">${clarifyUrl}</a></p>
  <p>Direct Deals</p>
</body>
</html>`;
}
