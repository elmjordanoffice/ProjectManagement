import { itemTitle, type AnyItem } from '@almodeer/domain';
import { byHandWords, contractPaperWords, interpolate, isolate, type Locale, type Messages } from '@almodeer/i18n';
import { fieldRows } from '../../screens/reading/fields';
import type { Fact } from './useFacts';

function said(m: Messages, locale: Locale, kind: Fact['kind'], fields: Fact['fields']): Map<string, string> {
  const item = { kind, fields } as AnyItem;
  return new Map([['title', itemTitle(item) ?? ''], ...fieldRows(m, locale, item).map((r) => [r.key, r.value] as const)]);
}

/** What stood there before a person changed it, and only that: "Deputy read: 22 June 2027", or "At first: …" where a person had written it. */
export function wasRead(m: Messages, locale: Locale, fact: Pick<Fact, 'kind' | 'fields' | 'extractedFields' | 'reviewStatus' | 'origin'>): string | null {
  if (fact.reviewStatus !== 'corrected' || !fact.extractedFields) return null;
  const before = said(m, locale, fact.kind, fact.extractedFields);
  const now = said(m, locale, fact.kind, fact.fields);
  const changed = [...new Set([...before.keys(), ...now.keys()])].filter((key) => before.get(key) !== now.get(key));
  if (!changed.length) return null;
  const values = changed.map((key) => isolate(before.get(key) || m.review.notStated));
  return interpolate(fact.origin === 'manual' ? byHandWords(locale).first : contractPaperWords(locale).fact.was, { values: values.join(locale === 'ar' ? '، ' : ', ') });
}
