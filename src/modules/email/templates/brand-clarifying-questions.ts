/**
 * E3 — Brand: clarifying questions (docs/EMAILS.md).
 * Domain module: no Next.js imports.
 */
import { escapeHtml } from '../escape-html';
import {
  emailOrderedList,
  emailParagraph,
  wrapTransactionalEmail,
} from './layout';

export type BrandClarifyingQuestionsParams = {
  contactName: string;
  creatorDisplayName: string;
  questions: string[];
  clarifyUrl: string;
};

export function brandClarifyingQuestionsSubject(
  creatorDisplayName: string,
): string {
  return `A couple of quick questions about your brief to ${creatorDisplayName}`;
}

export function brandClarifyingQuestionsText(
  params: BrandClarifyingQuestionsParams,
): string {
  const { contactName, creatorDisplayName, questions, clarifyUrl } = params;
  const count = questions.length;
  const listed = questions.map((q, i) => `${i + 1}. ${q}`).join('\n');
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
  const count = params.questions.length;
  return wrapTransactionalEmail({
    preheader: `A couple of quick questions about your brief to ${params.creatorDisplayName}`,
    siteUrlHint: params.clarifyUrl,
    bodyHtml: [
      emailParagraph(`Hi ${contactName},`),
      emailParagraph(
        `Thanks again for your brief to ${creatorDisplayName}. To help them review it, could you answer ${count} short question(s)?`,
      ),
      emailOrderedList(params.questions),
      emailParagraph('Answer here (link valid for 7 days):'),
    ].join('\n'),
    cta: { href: params.clarifyUrl, label: 'Answer questions' },
  });
}
