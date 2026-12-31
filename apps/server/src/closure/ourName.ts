/**
 * Deputy's lines say where a milestone was accepted, "accepted in Almodeer", and its letter often says it after them. Which app we
 * keep our records in is nothing of the client's, and «في التطبيق» reads there as the app that was delivered to them. So what is
 * written on the paper leaves it out, and Deputy goes on reading the lines its evaluation was recorded with.
 */
import type { ClosurePackContent } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';

const OURS: Record<Locale, { words: string; said: RegExp; only: RegExp }> = {
  en: { words: 'in Almodeer', said: /(?:, as recorded)? in Almodeer\b/g, only: /\b(?:accepted|recorded)\b/ },
  // The one before a day or at the end of what is said: «تشغيل تطبيق المناوبات في التطبيق في 4 يناير» keeps the app that is its name.
  ar: { words: 'في التطبيق', said: /(?: (?:وفق ما|كما) سُجِّل)? في التطبيق(?= في \d|[،؛.]|$)/g, only: /قُبل|سُجِّل/ },
};

/** A sentence of Deputy's as it goes on the pack: without our app's name, unless the project itself says those words of something it made. */
export function withoutOurName(locale: Locale, text: string, content: Pick<ClosurePackContent, 'project' | 'milestones'>): string {
  const { words, said, only } = OURS[locale];
  if (!only.test(text) || [content.project.name, ...content.milestones.map((m) => m.name)].some((name) => name.includes(words))) return text;
  return text.replace(said, '');
}
