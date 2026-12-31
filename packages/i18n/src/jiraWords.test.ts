/**
 * The Jira import's words (docs/delivery-and-agile.md sections 16.3 and 24.2) in both languages: the
 * sentences the design writes, word for word, the plural forms of every count, and «بند» for an issue,
 * never «مشكلة», which names an entry of the issue log.
 */
import { describe, expect, it } from 'vitest';
import { ISOLATE_END, ISOLATE_START, interpolate, type Locale } from './format';
import { ar, en, messages } from './index';
import { jiraAlreadyHereText, jiraChoicesLeft, jiraChoicesLeftText, jiraHistoryLines, jiraImportedText, jiraImportLabel, jiraIssuesFoundText, jiraLeftOutText, jiraList } from './jiraWords';

const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '');
const both = (fn: (locale: Locale) => string) => [plain(fn('en')), plain(fn('ar'))];
const NONE = { comments: 0, attachments: 0, labels: 0, components: 0, priorities: 0, timeTracking: 0, watchers: 0 };

describe('the words of section 16.3', () => {
  it('names the action as the design does', () => {
    expect([en.jira.createRelease, ar.jira.createRelease]).toEqual(['Create a release', 'إنشاء إصدار']);
    expect([en.jira.leaveWithout, ar.jira.leaveWithout]).toEqual(['Leave without a release', 'دون إصدار']);
    expect([en.jira.dueSwitch, ar.jira.dueSwitch]).toEqual(['Bring Jira’s due dates in as deadlines', 'اعتماد مواعيد Jira مواعيد نهائية']);
    expect(both((l) => interpolate(messages(l).jira.history.inJira, { sprints: 'WGA Sprint 7' }))).toEqual([
      'In Jira: WGA Sprint 7',
      'في Jira: WGA Sprint 7',
    ]);
  });

  it('says what is left out as the design writes it', () => {
    expect(both((l) => jiraLeftOutText(l, { ...NONE, comments: 12, attachments: 3, labels: 40 }))).toEqual([
      '12 comments, 3 attachments and 40 labels are not brought in.',
      'لا تُستورد: 12 تعليقًا، 3 مرفقات و40 وسمًا.',
    ]);
    expect(both((l) => jiraLeftOutText(l, { ...NONE, comments: 1 }))).toEqual(['1 comment is not brought in.', 'لا تُستورد: تعليق واحد.']);
    expect(both((l) => jiraLeftOutText(l, { ...NONE, labels: 2 }))).toEqual(['2 labels are not brought in.', 'لا تُستورد: وسمان.']);
    expect(both((l) => jiraLeftOutText(l, { ...NONE, timeTracking: 3, watchers: 12 }))).toEqual([
      'the time tracking of 3 issues and 12 watchers are not brought in.',
      'لا تُستورد: تتبّع الوقت لـ3 بنود و12 متابِعًا.',
    ]);
    expect(both((l) => jiraLeftOutText(l, NONE))).toEqual(['Nothing in the file is left out.', 'يُستورد كل ما في الملف.']);
  });

  it('says the issues already here, and the main action, in the plural forms of «بند»', () => {
    expect(both((l) => jiraAlreadyHereText(l, 24))).toEqual(['24 issues are already here.', 'موجود هنا بالفعل: 24 بندًا.']);
    expect([1, 2, 3, 12, 100].map((n) => jiraAlreadyHereText('ar', n))).toEqual([
      'موجود هنا بالفعل: بند واحد.',
      'موجود هنا بالفعل: بندان.',
      'موجود هنا بالفعل: 3 بنود.',
      'موجود هنا بالفعل: 12 بندًا.',
      'موجود هنا بالفعل: 100 بند.',
    ]);
    expect(jiraAlreadyHereText('en', 1)).toBe('1 issue is already here.');
    expect(both((l) => jiraImportLabel(l, 24))).toEqual(['Import 24 issues', 'استيراد 24 بندًا']);
    // After «استيراد» the count is in the genitive: «بندين» for two.
    expect([1, 2, 3, 12, 100].map((n) => jiraImportLabel('ar', n))).toEqual(['استيراد بند واحد', 'استيراد بندين', 'استيراد 3 بنود', 'استيراد 12 بندًا', 'استيراد 100 بند']);
    expect(jiraImportLabel('en', 1)).toBe('Import 1 issue');
  });

  it('counts the issues by kind', () => {
    const kinds = { epics: 3, stories: 15, bugs: 4, tasks: 0, subtasks: 2, others: 0 };
    expect(both((l) => jiraIssuesFoundText(l, 24, kinds))).toEqual([
      '24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks.',
      '24 بندًا: 3 محاور، 15 قصة، 4 أعطال ومهمتان فرعيتان.',
    ]);
    expect(both((l) => jiraIssuesFoundText(l, 1, { ...kinds, epics: 0, stories: 1, bugs: 0, subtasks: 0 }))).toEqual(['1 issue: 1 story.', 'بند واحد: قصة واحدة.']);
  });

  it('says what came in by kind, and by how much the backlog grew', () => {
    const kinds = { epics: 3, stories: 15, bugs: 4, tasks: 0, subtasks: 2, others: 0 };
    expect(both((l) => jiraImportedText(l, { kinds, toDo: 14 }))).toEqual([
      '3 epics, 15 stories, 4 bugs and 2 sub-tasks. The backlog has 14 more to do.',
      '3 محاور، 15 قصة، 4 أعطال ومهمتان فرعيتان. زاد ما بقي للإنجاز في قائمة العمل 14 بندًا.',
    ]);
    expect(both((l) => jiraImportedText(l, { kinds: { ...kinds, epics: 0, bugs: 0, stories: 1, subtasks: 0 }, toDo: 0 }))).toEqual([
      '1 story. The backlog has no more to do than before.',
      'قصة واحدة. لم يزد ما بقي للإنجاز في قائمة العمل.',
    ]);
  });

  it('writes an imported item’s history: its key, its Jira sprints and the day Jira says it was done', () => {
    const lines = (l: Locale) => jiraHistoryLines(l, { key: 'WGA-4', sprints: ['WGA Sprint 7', 'WGA Sprint 8'], doneOn: '2026-10-07', importedOn: '2027-03-10' }).map(plain);
    expect(lines('en')).toEqual(['Imported as WGA-4 on 10 March 2027', 'In Jira: WGA Sprint 7 and WGA Sprint 8', 'Done on 7 October 2026, from Jira. It counts in no sprint here.']);
    expect(lines('ar')[1]).toBe('في Jira: WGA Sprint 7 و\u00A0WGA Sprint 8');
    expect(lines('ar')[0]).toBe('استُورد من Jira في 10 مارس 2027 · المفتاح WGA-4');
    expect(jiraHistoryLines('en', { key: 'WGA-7', sprints: [], doneOn: null, importedOn: '2027-03-10' })).toHaveLength(1);
  });

  it('joins lists in each language’s way', () => {
    expect(jiraList('en', ['a'])).toBe('a');
    expect(jiraList('en', ['a', 'b'])).toBe('a and b');
    expect(jiraList('ar', ['أ', 'ب', 'ج'])).toBe('أ، ب وج');
    // «و» takes a space before a name in Latin letters, isolated or not, and no line breaks at it.
    expect(jiraList('ar', ['3 محاور', '4 أعطال'])).toBe('3 محاور و4 أعطال');
    expect(jiraList('ar', ['\u2068WGA Sprint 7\u2069', '\u2068WGA Sprint 8\u2069'])).toBe('\u2068WGA Sprint 7\u2069 و\u00A0\u2068WGA Sprint 8\u2069');
  });
});

describe('the choices left before importing (the screen review of step 3f-b)', () => {
  it('counts them by kind, each part on its own to link to its row', () => {
    expect(both((l) => jiraChoicesLeftText(l, { statuses: 1, types: 0, versions: 1 }))).toEqual(['2 choices left: 1 status and 1 fix version.', 'بقي اختياران: حالة واحدة وإصدار واحد.']);
    expect(both((l) => jiraChoicesLeftText(l, { statuses: 3, types: 1, versions: 0 }))).toEqual(['4 choices left: 3 statuses and 1 issue type.', 'بقيت 4 اختيارات: 3 حالات ونوع واحد.']);
    expect(jiraChoicesLeft('en', { statuses: 1, types: 0, versions: 0 })).toEqual({ head: '1 choice left:', parts: [{ kind: 'statuses', text: '1 status' }] });
    expect(jiraChoicesLeft('en', { statuses: 0, types: 0, versions: 0 })).toBeNull();
  });
});

describe('an issue from Jira is «بند» in Arabic', () => {
  const leaves = (obj: unknown): string[] => Object.values(obj as Record<string, unknown>).flatMap((v) => (typeof v === 'string' ? [v] : leaves(v)));

  it('never «مشكلة», which names an entry of the issue log', () => {
    for (const text of leaves(ar.jira)) expect(text).not.toMatch(/مشكل/);
    expect(leaves(ar.jira).some((t) => /بند|بنود/.test(t))).toBe(true);
  });
});
