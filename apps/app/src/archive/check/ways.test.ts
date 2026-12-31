import { describe, expect, it } from 'vitest';
import { archiveCheckLine, archivePageWords, messages } from '@almodeer/i18n';
import { leftWith, namedLine, sorted, waysOf, type CheckLine } from './ways';

const line = (check: CheckLine['check'], items: [kind: string, id: string, label: string][], state: CheckLine['state'] = 'gap') => ({ check, state, answer: null, items: items.map(([kind, id, label]) => ({ kind, id, label })) }) as CheckLine;
const ways = (l: CheckLine) => waysOf({ locale: 'en', m: messages('en'), hrefOf: (id) => `/held/${id}` }, l);
const places = (l: CheckLine) => ways(l).map((w) => (w.is === 'page' ? w.href : `${w.is}:${w.id}`));

describe('where a check of the archive is settled', () => {
  it('opens the paper, the plan, the task or the page that settles it', () => {
    expect(places(line('contract_missing', [['plan', 'contract', 'contract']]))).toEqual(['/plan/documents?add=contract']);
    expect(places(line('plan_not_approved', [['plan', 'p', 'risks']]))).toEqual(['/plan/plans/risks']);
    expect(places(line('acceptance_missing', [['task', 't', 'Go-live']]))).toEqual(['task:t']);
    expect(places(line('final_payment_unclaimed', [['instalment', 'i', 'Final acceptance']]))).toEqual(['/plan/contract']);
    expect(places(line('closure_report_missing', [['outgoing', 'closure_report', 'closure_report']]))).toEqual(['/report/reports']);
    expect(places(line('outgoing_unsent', [['outgoing', 'a', 'Letter'], ['outgoing', 'b', 'Report']]))).toEqual(['/held/a', '/held/b']);
    expect(places(line('lessons_unconfirmed', [['entry', 'l', 'One']]))).toEqual(['/plan/decisions?view=lessons&entry=l']);
    expect(places(line('lessons_unconfirmed', [['entry', 'l', 'One'], ['entry', 'n', 'Two']]))).toEqual(['/plan/decisions?view=lessons']);
    expect(places(line('items_open', [['commitment', 't', 'Send the letter'], ['entry', 'r', 'Hosting']]))).toEqual(['task:t', '/plan/risks?view=raid&entry=r']);
    expect(places(line('drafts_left', [['entry', 'd', 'A draft']]))).toEqual([]);
  });
  it('names the paper of a signed copy only where there are two to tell apart', () => {
    expect(ways(line('signed_copy_missing', [['outgoing', 'a', 'CR-2']]))[0]!.words).toBe('Add the signed copy');
    expect(ways(line('signed_copy_missing', [['outgoing', 'a', 'CR-2'], ['outgoing', 'b', 'CR-3']])).map((w) => w.words)).toEqual(['Add the signed copy of \u2068CR-2\u2069', 'Add the signed copy of \u2068CR-3\u2069']);
  });
  it('calls each paper by its own name where they are listed, and a plan by the name the app gives it', () => {
    expect(ways(line('acceptance_missing', [['task', 't', 'Project kick-off'], ['task', 'u', 'Go-live']])).map((w) => [w.name, w.typed])).toEqual([['Project kick-off', true], ['Go-live', true]]);
    expect(ways(line('plan_not_approved', [['plan', 'p', 'scope'], ['plan', 'q', 'risks']])).map((w) => [w.name, w.typed])).toEqual([['Scope statement', false], ['Risk register', false]]);
  });
  it('has a name over every check that can hold several papers', () => {
    const several = ['plan_not_approved', 'acceptance_missing', 'signed_copy_missing', 'outgoing_unsent', 'items_open'] as const;
    for (const check of several) {
      expect(ways(line(check, [['entry', 'a', 'One'], ['entry', 'b', 'Two']]))).toHaveLength(2);
      for (const locale of ['en', 'ar'] as const) expect(archivePageWords(locale).several[check]).toBeTruthy();
    }
    for (const check of ['contract_missing', 'final_payment_unclaimed', 'closure_report_missing', 'lessons_unconfirmed', 'drafts_left'] as const) expect(ways(line(check, [['entry', 'a', 'One'], ['entry', 'b', 'Two']])).length).toBeLessThan(2);
  });
  it('calls a plan by its name, in both languages, and counts several', () => {
    const one = line('plan_not_approved', [['plan', 'p', 'scope']]);
    expect(archiveCheckLine('en', namedLine(messages('en'), one))).toBe('The scope statement was drafted and never approved.');
    expect(archiveCheckLine('ar', namedLine(messages('ar'), one))).toBe('أُعدّت مسودة «\u2068بيان النطاق\u2069» ولم تُعتمد.');
    expect(archiveCheckLine('en', line('plan_not_approved', [['plan', 'p', 'scope'], ['plan', 'q', 'risks']]))).toBe('2 plans were drafted and never approved.');
    expect(archiveCheckLine('ar', line('signed_copy_missing', [['outgoing', 'a', 'CR-2'], ['outgoing', 'b', 'CR-3']]))).toBe('مستندان موقَّعان، لكن نسختيهما الموقَّعتين ليستا في الأرشيف.');
  });
});

describe('the order of the checks', () => {
  it('has what is open first, and what there was nothing of at the end', () => {
    const by = sorted([line('plan_not_approved', [], 'nothing'), line('contract_missing', [], 'in_place'), line('items_open', [], 'gap'), line('outgoing_unsent', [], 'answered')]);
    expect(Object.fromEntries(Object.entries(by).map(([state, lines]) => [state, lines.map((l) => l.check)]))).toEqual({ open: ['items_open'], answered: ['outgoing_unsent'], inPlace: ['contract_missing'], none: ['plan_not_approved'] });
  });
  it('says what is still to come though a reason was given: signed copies by their number, anything else by how many', () => {
    const copy = (n: number) => line('signed_copy_missing', Array.from({ length: n }, (_, i) => ['outgoing', `${i}`, `CR-${i}`]), 'answered');
    expect([leftWith('en', [copy(1)]), leftWith('en', [copy(2)])]).toEqual(['one signed copy still to come', '2 signed copies still to come']);
    expect(leftWith('en', [copy(1), line('outgoing_unsent', [['outgoing', 'a', 'Letter']], 'answered')])).toBe('2 things left open with a reason');
    expect(leftWith('ar', [copy(1)])).toBe('ولم تصل بعد نسخة موقَّعة واحدة');
  });
});
