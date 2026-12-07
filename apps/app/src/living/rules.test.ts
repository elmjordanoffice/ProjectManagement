import { describe, expect, it, vi } from 'vitest';
import type { CalendarRow, DueRule } from '@almodeer/domain';
import { formFromRule, livingNext, markTarget, PASSAGES_SHOWN, passagesFor, previewFromForm, retryFailed, ruleFromForm, sentencesOf, type RuleForm } from './rules';

const FACT = '00000000-0000-4000-8000-000000000001';
const TASK = '00000000-0000-4000-8000-000000000002';
const CLAUSE = '00000000-0000-4000-8000-000000000003';
const base = { source: 'fact' as const, factId: FACT };

/** A form with the choices the manager makes on every rule already made, unless a test says otherwise. */
function form(extra: Partial<RuleForm>): RuleForm {
  return { ...formFromRule({}, 'Final report'), owedBy: 'supplier', unit: 'calendar_days', direction: 'after', everyUnit: 'weeks', ...extra };
}

describe('the rule form', () => {
  it('starts empty where the rule says nothing', () => {
    const f = formFromRule({}, 'Monthly report');
    expect(f).toMatchObject({
      mode: null,
      label: 'Monthly report',
      owedBy: null,
      offsetN: '',
      unit: null,
      direction: null,
      anchorKind: null,
      everyUnit: null,
      firstOn: '',
      event: null,
      onSilence: 'nothing',
      remindDays: 5,
    });
  });

  it('reads back a confirmed rule', () => {
    const f = formFromRule({
      mode: 'once',
      label: 'Design report',
      owedBy: 'supplier',
      anchor: { kind: 'fact', link: { id: FACT, key: 'k', hash: 'a'.repeat(64), label: 'Start Date' } },
      offset: { n: 45, unit: 'working_days', direction: 'before' },
      remindDays: 3,
    });
    expect(f).toMatchObject({ mode: 'once', owedBy: 'supplier', offsetN: '45', unit: 'working_days', direction: 'before', anchorKind: 'fact', anchorFactId: FACT, remindDays: 3 });
    expect(formFromRule({ anchor: { kind: 'task_finish', taskId: TASK } }).anchorTaskId).toBe(TASK);
    expect(formFromRule({ anchor: { kind: 'date', on: '2027-05-01' } }).anchorOn).toBe('2027-05-01');
  });
});

describe('the rule sent for confirming', () => {
  it('needs a label', () => {
    expect(ruleFromForm(form({ label: '  ', mode: 'ongoing' }), base)).toEqual({ ok: false, problem: 'label' });
  });

  it('asks for the kind of date when code could not read one', () => {
    expect(ruleFromForm(form({ mode: null }), base)).toEqual({ ok: false, problem: 'mode' });
  });

  it('asks who owes it, and what the time is counted in, when nothing read says', () => {
    // A clause read as a time limit after a request, with no number: the rest is the manager's to choose.
    const read: RuleForm = { ...formFromRule({ mode: 'on_event', event: 'request' }), label: 'Assess a requested change', offsetN: '14' };
    expect(ruleFromForm(read, { source: 'clause', factId: null })).toEqual({ ok: false, problem: 'owedBy' });
    expect(ruleFromForm({ ...read, owedBy: 'supplier' }, { source: 'clause', factId: null })).toEqual({ ok: false, problem: 'unit' });
    const chosen = ruleFromForm({ ...read, owedBy: 'supplier', unit: 'working_days' }, { source: 'clause', factId: null });
    expect(chosen.ok && chosen.rule).toMatchObject({ owedBy: 'supplier', offset: { n: 14, unit: 'working_days', direction: 'after' } });
  });

  it('asks before or after, and weeks or months, rather than assuming either', () => {
    const once: RuleForm = { ...formFromRule({ mode: 'once' }, 'Handover'), owedBy: 'supplier', offsetN: '14', unit: 'calendar_days', anchorKind: 'fact', anchorFactId: FACT };
    expect(ruleFromForm(once, base)).toEqual({ ok: false, problem: 'direction' });
    expect(ruleFromForm({ ...once, unit: null }, base)).toEqual({ ok: false, problem: 'unit' });
    const repeats: RuleForm = { ...formFromRule({ mode: 'repeats' }, 'Progress report'), owedBy: 'supplier', everyN: '2', firstOn: '2027-03-11' };
    expect(ruleFromForm(repeats, base)).toEqual({ ok: false, problem: 'everyUnit' });
  });

  it('asks nothing more for a date on the anchor’s own day: zero days is that day, counted in any unit', () => {
    const onTheDay: RuleForm = { ...formFromRule({ mode: 'once' }, 'Production release'), owedBy: 'supplier', offsetN: '0', anchorKind: 'fact', anchorFactId: FACT };
    const r = ruleFromForm(onTheDay, base);
    expect(r.ok && r.rule).toMatchObject({ mode: 'once', offset: { n: 0, unit: 'calendar_days', direction: 'after' } });
    // A unit or direction the manager did choose is kept.
    const chosen = ruleFromForm({ ...onTheDay, unit: 'working_days', direction: 'before' }, base);
    expect(chosen.ok && chosen.rule).toMatchObject({ offset: { n: 0, unit: 'working_days', direction: 'before' } });
  });

  it('sends a duty with no date without a time limit', () => {
    const r = ruleFromForm(form({ mode: 'ongoing', offsetN: '9' }), base);
    expect(r.ok && r.rule).toMatchObject({ mode: 'ongoing', offset: null, anchor: null, factId: FACT, source: 'fact' });
  });

  it('counts from a fact, a task or a typed day', () => {
    const fromFact = ruleFromForm(form({ mode: 'once', offsetN: '45', anchorKind: 'fact', anchorFactId: FACT }), base);
    expect(fromFact.ok && fromFact.rule).toMatchObject({ mode: 'once', anchor: { kind: 'fact', factId: FACT }, offset: { n: 45, unit: 'calendar_days', direction: 'after' } });
    const fromTask = ruleFromForm(form({ mode: 'once', offsetN: '٣', unit: 'working_days', direction: 'before', anchorKind: 'task_start', anchorTaskId: TASK }), base);
    expect(fromTask.ok && fromTask.rule).toMatchObject({ anchor: { kind: 'task_start', taskId: TASK }, offset: { n: 3, unit: 'working_days', direction: 'before' } });
    const onDay = ruleFromForm(form({ mode: 'once', offsetN: '0', anchorKind: 'date', anchorOn: '1 May 2027' }), base);
    expect(onDay.ok && onDay.rule).toMatchObject({ anchor: { kind: 'date', on: '2027-05-01' }, offset: { n: 0 } });
  });

  it('takes no number for an empty offset: "on the day" is a 0 the manager types', () => {
    expect(ruleFromForm(form({ mode: 'once', offsetN: '', anchorKind: 'date', anchorOn: '1 May 2027' }), base)).toEqual({ ok: false, problem: 'offset' });
    expect(ruleFromForm(form({ mode: 'once', offsetN: '  ', anchorKind: 'fact', anchorFactId: FACT }), base)).toEqual({ ok: false, problem: 'offset' });
  });

  it('refuses a once rule without what it counts from', () => {
    expect(ruleFromForm(form({ mode: 'once', offsetN: '5', anchorKind: null }), base)).toEqual({ ok: false, problem: 'anchor' });
    expect(ruleFromForm(form({ mode: 'once', offsetN: '5', anchorKind: 'fact', anchorFactId: null }), base)).toEqual({ ok: false, problem: 'anchor' });
    expect(ruleFromForm(form({ mode: 'once', offsetN: '0', anchorKind: 'date', anchorOn: '31 Feb 2027' }), base)).toEqual({ ok: false, problem: 'anchorDate' });
    expect(ruleFromForm(form({ mode: 'once', offsetN: '2', unit: 'hours', anchorKind: 'fact', anchorFactId: FACT }), base)).toEqual({ ok: false, problem: 'hours' });
    expect(ruleFromForm(form({ mode: 'once', offsetN: '-4', anchorKind: 'fact', anchorFactId: FACT }), base)).toEqual({ ok: false, problem: 'offset' });
    expect(ruleFromForm(form({ mode: 'once', offsetN: '5000', anchorKind: 'fact', anchorFactId: FACT }), base)).toEqual({ ok: false, problem: 'offset' });
  });

  it('sends a repeating rule without an anchor', () => {
    const r = ruleFromForm(form({ mode: 'repeats', everyN: '2', everyUnit: 'weeks', firstOn: '2027-03-11', untilOn: '', anchorKind: 'fact', anchorFactId: FACT }), base);
    expect(r.ok && r.rule).toMatchObject({ mode: 'repeats', every: { n: 2, unit: 'weeks' }, firstOn: '2027-03-11', untilOn: null, anchor: null, offset: null });
  });

  it('refuses a repeating rule that cannot be counted', () => {
    expect(ruleFromForm(form({ mode: 'repeats', everyN: '0', firstOn: '2027-03-11' }), base)).toEqual({ ok: false, problem: 'every' });
    expect(ruleFromForm(form({ mode: 'repeats', everyN: '53', firstOn: '2027-03-11' }), base)).toEqual({ ok: false, problem: 'every' });
    expect(ruleFromForm(form({ mode: 'repeats', everyN: '1', firstOn: 'soon' }), base)).toEqual({ ok: false, problem: 'firstOn' });
    expect(ruleFromForm(form({ mode: 'repeats', everyN: '1', firstOn: '2027-03-11', untilOn: '2027-03-01' }), base)).toEqual({ ok: false, problem: 'untilOn' });
  });

  it('sends an event rule that always runs after the event', () => {
    const r = ruleFromForm(form({ mode: 'on_event', event: 'request', offsetN: '24', unit: 'hours', direction: 'before' }), base);
    expect(r.ok && r.rule).toMatchObject({ mode: 'on_event', event: 'request', offset: { n: 24, unit: 'hours', direction: 'after' }, onSilence: 'nothing', silenceFactId: null });
  });

  it('keeps silence counting as acceptance only for a delivery with its clause', () => {
    const delivery = ruleFromForm(form({ mode: 'on_event', event: 'delivery', offsetN: '10', unit: 'working_days', onSilence: 'deemed_accepted', silenceFactId: CLAUSE }), base);
    expect(delivery.ok && delivery.rule).toMatchObject({ onSilence: 'deemed_accepted', silenceFactId: CLAUSE });
    const request = ruleFromForm(form({ mode: 'on_event', event: 'request', offsetN: '10', onSilence: 'deemed_accepted', silenceFactId: CLAUSE }), base);
    expect(request.ok && request.rule).toMatchObject({ onSilence: 'nothing', silenceFactId: null });
    expect(ruleFromForm(form({ mode: 'on_event', event: 'delivery', offsetN: '10', onSilence: 'deemed_accepted', silenceFactId: null }), base)).toEqual({ ok: false, problem: 'silenceClause' });
    expect(ruleFromForm(form({ mode: 'on_event', event: null, offsetN: '10' }), base)).toEqual({ ok: false, problem: 'event' });
    expect(ruleFromForm(form({ mode: 'on_event', event: 'delivery', offsetN: '' }), base)).toEqual({ ok: false, problem: 'offset' });
  });

  it('keeps the reminder within its range', () => {
    const r = ruleFromForm(form({ mode: 'ongoing', remindDays: 90 }), base);
    expect(r.ok && r.rule.remindDays).toBe(60);
  });
});

describe('the live preview', () => {
  it('computes dates while the label is still empty, and confirming still asks for one', () => {
    const timing = form({ label: '', mode: 'once', offsetN: '45', anchorKind: 'fact', anchorFactId: FACT });
    const preview = previewFromForm(timing, base, 'Set the date for “Design report”');
    expect(preview.ok && preview.rule).toMatchObject({ mode: 'once', offset: { n: 45 }, anchor: { kind: 'fact', factId: FACT } });
    expect(ruleFromForm(timing, base)).toEqual({ ok: false, problem: 'label' });
  });

  it('computes dates before who owes it is chosen, and confirming still asks', () => {
    const timing: RuleForm = { ...formFromRule({ mode: 'once', offset: { n: 45, unit: 'calendar_days', direction: 'after' } }, 'Design report'), anchorKind: 'fact', anchorFactId: FACT };
    expect(previewFromForm(timing, base, 'Sheet title').ok).toBe(true);
    expect(ruleFromForm(timing, base)).toEqual({ ok: false, problem: 'owedBy' });
  });

  it('keeps the label typed, and waits for what the timing still needs', () => {
    const typed = previewFromForm(form({ label: 'Design report', mode: 'ongoing' }), base, 'Sheet title');
    expect(typed.ok && typed.rule.label).toBe('Design report');
    expect(previewFromForm(form({ label: '', mode: 'once', offsetN: '', anchorKind: null }), base, 'Sheet title')).toEqual({ ok: false, problem: 'offset' });
  });
});

describe('marking a date', () => {
  const rule = { id: 'r1' } as DueRule;
  const row = (extra: Partial<CalendarRow>): Pick<CalendarRow, 'source' | 'rule' | 'occurrence'> =>
    ({ source: 'rule', rule, occurrence: { ruleId: 'r1', on: '2027-01-17', state: 'earlier', mark: null }, ...extra }) as never;

  it('marks and undoes a date its rule gives, in Earlier as in any group with a date', () => {
    expect(markTarget(row({}))).toEqual({ rule, on: '2027-01-17' });
    expect(markTarget(row({ source: 'fact', occurrence: { ruleId: 'r1', on: '2027-01-17', state: 'marked', mark: { status: 'done', note: null } } as never }))).toEqual({
      rule,
      on: '2027-01-17',
    });
  });

  it('leaves plan milestones, payments and review windows to where they are settled', () => {
    for (const source of ['plan', 'payment', 'review'] as const) expect(markTarget(row({ source })), source).toBeNull();
  });

  it('marks nothing without a date, or for a date another rule gives', () => {
    expect(markTarget(row({ occurrence: { ruleId: 'r1', on: null } as never }))).toBeNull();
    expect(markTarget(row({ occurrence: null }))).toBeNull();
    expect(markTarget(row({ occurrence: { ruleId: 'r2', on: '2027-01-17' } as never }))).toBeNull();
    expect(markTarget(row({ rule: null }))).toBeNull();
  });
});

describe('the clause picker', () => {
  // 44 passages, as many as the demo contract has, with Annex B's five last.
  const clauses = Array.from({ length: 39 }, (_, i) => `${Math.floor(i / 3) + 1}.${(i % 3) + 1}`);
  const passages = [...clauses, 'B.1', 'B.2', 'B.3', 'B.4', 'B.5'].map((clauseRef) => ({ clauseRef, heading: null, text: `Text of clause ${clauseRef}` }));

  it('lists the first passages and counts every match, so the list can say the rest are found by typing', () => {
    const all = passagesFor(passages, '');
    expect(all.shown).toHaveLength(PASSAGES_SHOWN);
    expect(all.matched).toBe(44);
    expect(all.shown.map((p) => p.clauseRef)).not.toContain('B.2');
    const annex = passagesFor(passages, 'b.');
    expect(annex).toEqual({ shown: passages.slice(39), matched: 5 });
    expect(passagesFor(passages, ' 7.')).toMatchObject({ matched: 3 });
  });

  it('retries every query that failed, the passages of a document as well as the list of documents', () => {
    const query = (isError: boolean) => ({ isError, refetch: vi.fn() });
    const documents = query(false);
    const passagesOk = query(false);
    const passagesFailed = query(true);
    retryFailed([documents, passagesOk, passagesFailed]);
    expect(passagesFailed.refetch).toHaveBeenCalledTimes(1);
    expect(documents.refetch).not.toHaveBeenCalled();
    expect(passagesOk.refetch).not.toHaveBeenCalled();
  });
});

describe('the sentences of a clause', () => {
  it('cuts at sentence ends but not inside clause numbers', () => {
    expect(sentencesOf('The Client shall review within 10 days under clause 7.3. Silence counts as acceptance; payment follows.')).toEqual([
      'The Client shall review within 10 days under clause 7.3.',
      'Silence counts as acceptance;',
      'payment follows.',
    ]);
  });

  it('cuts Arabic text at Arabic punctuation and line breaks', () => {
    expect(sentencesOf('يراجع العميل التسليم خلال 10 أيام عمل؛ ويُعد سكوته قبولًا\nتُدفع الفاتورة خلال 30 يومًا')).toEqual([
      'يراجع العميل التسليم خلال 10 أيام عمل؛',
      'ويُعد سكوته قبولًا',
      'تُدفع الفاتورة خلال 30 يومًا',
    ]);
  });
});

describe('the next step on contract dates and money', () => {
  const none = { datesToSet: 0, isProjectManager: true, drafts: [], acceptedStillOpen: [] };

  it('asks for the dates still to set first', () => {
    expect(livingNext({ ...none, datesToSet: 2, drafts: [{ id: 'd', sequence: 1 }] })).toEqual({ kind: 'setDates', count: 2 });
  });

  it('offers the earliest draft to the project manager only', () => {
    const drafts = [
      { id: 'd2', sequence: 2 },
      { id: 'd1', sequence: 1 },
    ];
    expect(livingNext({ ...none, drafts })).toEqual({ kind: 'approve', id: 'd1', sequence: 1 });
    expect(livingNext({ ...none, isProjectManager: false, drafts })).toBeNull();
  });

  it('then points at an accepted milestone still open', () => {
    expect(livingNext({ ...none, acceptedStillOpen: [{ id: 't', name: 'Solution design accepted' }] })).toEqual({ kind: 'markAccepted', taskId: 't', name: 'Solution design accepted' });
    expect(livingNext(none)).toBeNull();
  });
});
