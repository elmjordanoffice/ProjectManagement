/**
 * The words of the Jira import (docs/delivery-and-agile.md section 16.3) that put several counts in one
 * sentence: what the file holds by kind, and what is left out. Each takes the counts as the server
 * gave them; nothing here counts. Lists read "a, b and c" in English and «a، وb، وc» in Arabic, and a
 * count of nought is left out of a list rather than said.
 */
import { formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).jira;

/** "a, b and c" in English, «a، وb، وc» in Arabic. */
export function jiraList(locale: Locale, parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  if (locale === 'ar') return parts.join('، و');
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

export interface JiraKindsForWords {
  epics: number;
  stories: number;
  bugs: number;
  tasks: number;
  subtasks: number;
  others: number;
}

/** "24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks." */
export function jiraIssuesFoundText(locale: Locale, issues: number, kinds: JiraKindsForWords): string {
  const w = words(locale);
  const parts = (Object.keys(w.kinds) as (keyof JiraKindsForWords)[]).filter((k) => kinds[k] > 0).map((k) => pluralise(locale, w.kinds[k], kinds[k]));
  const head = pluralise(locale, w.issues, issues);
  return parts.length === 0 ? `${head}.` : interpolate(w.issuesFound, { issues: head, kinds: jiraList(locale, parts) });
}

export interface JiraLeftOutForWords {
  comments: number;
  attachments: number;
  labels: number;
  components: number;
  priorities: number;
  timeTracking: number;
  watchers: number;
}

/** "12 comments, 3 attachments and 40 labels are not brought in.", or that nothing is left out. */
export function jiraLeftOutText(locale: Locale, leftOut: JiraLeftOutForWords): string {
  const w = words(locale);
  const kinds = (Object.keys(w.leftOutParts) as (keyof JiraLeftOutForWords)[]).filter((k) => leftOut[k] > 0);
  if (kinds.length === 0) return w.nothingLeftOut;
  const parts = kinds.map((k) => pluralise(locale, w.leftOutParts[k], leftOut[k]));
  // One thing alone takes "is"; a list, or a count over one, takes "are".
  const many = kinds.length > 1 ? 2 : leftOut[kinds[0]!];
  return pluralise(locale, w.leftOut, many === 1 ? 1 : 2, { parts: jiraList(locale, parts) });
}

/** "Import 24 items", «استيراد 24 بندًا». */
export function jiraImportLabel(locale: Locale, items: number): string {
  return pluralise(locale, words(locale).import, items);
}

/** "24 issues are already here.", «موجود هنا بالفعل: 24 بندًا.» */
export function jiraAlreadyHereText(locale: Locale, issues: number): string {
  return pluralise(locale, words(locale).alreadyHere, issues);
}

/** An imported item's history: when it came in and under which key, the sprints it was in in Jira, and the day Jira says it was done. */
export function jiraHistoryLines(locale: Locale, jira: { key: string; sprints: readonly string[]; doneOn: string | null; importedAt: Date | string }): string[] {
  const w = words(locale).history;
  const own = (s: string) => (locale === 'ar' ? isolate(s) : s);
  const lines = [interpolate(w.key, { key: own(jira.key), date: formatDate(locale, jira.importedAt, 'long', 'local') })];
  if (jira.sprints.length > 0) lines.push(interpolate(w.inJira, { sprints: jiraList(locale, jira.sprints.map(own)) }));
  if (jira.doneOn) lines.push(interpolate(w.doneOn, { date: formatDate(locale, jira.doneOn, 'long') }));
  return lines;
}
