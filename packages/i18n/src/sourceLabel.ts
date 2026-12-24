import { formatDate, interpolate, type Locale } from './format';
import { isolateName } from './names';

const words = {
  en: { comment: 'A comment on {task}, {date}', acceptance: 'The acceptance of {task}, {date}' },
  ar: { comment: 'تعليق على {task}، {date}', acceptance: 'قبول {task}، {date}' },
} as const;

/** How the record keeps what a row was drafted from: the task's name, then the day as the database writes it. */
const KEPT = /^(.+), (\d{4}-\d{2}-\d{2})$/;

/** What a register row was drafted from, in the reader's language and with the day as people write it. */
export function sourceLabel(locale: Locale, { kind, label }: { kind: string; label: string }): string {
  const kept = kind === 'comment' || kind === 'acceptance' ? KEPT.exec(label) : null;
  return kept ? interpolate(words[locale][kind as 'comment' | 'acceptance'], { task: isolateName(locale, kept[1]!), date: formatDate(locale, kept[2]!, 'long') }) : label;
}
