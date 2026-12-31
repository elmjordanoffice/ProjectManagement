import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dayNumber, isoOfDay } from '@almodeer/charts';
import { changeDates, WhatIfChange, workOutScenario, type WhatIfChangeKind, type WhatIfPlan } from '@almodeer/domain';
import { ar, en, whatIfPageWords, type Locale } from '@almodeer/i18n';
import { ahead, calendarOf, dated, GROUPS, lineOf, missingFor, nameOf, newChange, pairs, partsOf, roundStep, western } from './changes';
import { reaches, stepped, tryOf, type Hold } from './hold';
import { handleOf, meansOf, standsAt } from './say';
import { setApart, type SideOption } from './side';
import { keepTries, nextKey, triesOf, withDraft, withEdit, withHand, withMoved, withoutDraft, withRest, withSent } from './store';

/** The patient portal's plan as What if reads it on 10 March 2027. */
const plan = JSON.parse(readFileSync(new URL('../../../e2e/sheet/answers/whatif.json', import.meta.url), 'utf8')) as WhatIfPlan;
const words = (locale: Locale) => whatIfPageWords(locale, plan.today);
const w = words('en');
/** The words as read: without the invisible marks, and with plain spaces. */
const read = (s: string | null | undefined) => (s ?? '').replace(/[\u2060\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
const taskOf = (name: string) => plan.schedule.tasks.find((t) => t.name === name)!;
const overlap = newChange('overlap', plan) as Extract<WhatIfChange, { kind: 'overlap' }>;
const of = (change: WhatIfChange) => workOutScenario(plan, [change], 'plan', undefined, { chances: false });
const tried = (change: WhatIfChange) => tryOf(change, plan, of(change))!;
const KINDS = GROUPS.flatMap(({ kinds }) => kinds);

describe('a new change', () => {
  it('is offered for every kind there is, once', () => {
    expect([...KINDS].sort()).toEqual(WhatIfChange.options.map((o) => o.shape.kind.value).sort());
  });

  it('is filled in from the plan, so that it can be worked out at once', () => {
    for (const kind of KINDS) {
      const change = newChange(kind, plan);
      expect(change, kind).not.toBeNull();
      expect(WhatIfChange.safeParse(change).success, kind).toBe(true);
      expect(partsOf('en', w, change!, plan), kind).not.toBeNull();
      expect(of(change!).skipped, kind).toEqual([]);
    }
  });

  it('is about work still to come', () => {
    const open = new Set(dated(plan).map((t) => t.id));
    expect(open.size).toBeGreaterThan(0);
    for (const t of plan.schedule.tasks) if (t.status === 'done') expect(open.has(t.id)).toBe(false);
    for (const { task, from } of pairs(plan)) expect([task.status, from.status]).not.toContain('done');
  });

  it('asks about nothing that finished work rests on or waits for', () => {
    const done = new Set(plan.schedule.tasks.filter((t) => t.status === 'done').map((t) => t.id));
    // The first of the log is about work that is done.
    expect(done.has(plan.assumptions[0]!.taskId!)).toBe(true);
    const about = (entryId: string) => [...plan.assumptions, ...plan.dependencies].find((x) => x.id === entryId)!.taskId!;
    for (const kind of ['assumption', 'dependency'] as const) expect(done.has(about((newChange(kind, plan) as { entryId: string }).entryId)), kind).toBe(false);
    for (const entry of ahead(plan, [...plan.assumptions, ...plan.dependencies])) expect(done.has(entry.taskId!), entry.title).toBe(false);
    // With every one of its tasks done, the log has nothing to ask about.
    const ended: WhatIfPlan = { ...plan, schedule: { ...plan.schedule, tasks: plan.schedule.tasks.map((t) => ({ ...t, status: 'done' as const })) } };
    expect([newChange('assumption', ended), newChange('dependency', ended)]).toEqual([null, null]);
  });

  it('says what the plan has nothing of', () => {
    const bare: WhatIfPlan = { ...plan, dependencies: [], assumptions: [], clientDuties: [], lines: [], schedule: { ...plan.schedule, links: [] } };
    for (const kind of ['dependency', 'assumption', 'duty', 'overlap', 'cost'] as const) {
      expect(newChange(kind, bare)).toBeNull();
      expect(missingFor(kind, w).length).toBeGreaterThan(5);
    }
  });
});

describe('what a change says', () => {
  it('has the names in it, in both languages', () => {
    for (const locale of ['en', 'ar'] as const)
      for (const kind of KINDS) {
        const line = lineOf(locale, words(locale), newChange(kind, plan)!, plan);
        expect(line, `${locale} ${kind}`).not.toMatch(/[{}]|undefined/);
      }
    expect(read(lineOf('en', w, overlap, plan))).toContain('Build appointment booking');
  });

  it('says how long after its day a dependency would come, and nothing where it comes in time', () => {
    const { id, neededBy, title } = plan.dependencies.find((d) => d.neededBy)!;
    const on = (days: number) => partsOf('en', w, { kind: 'dependency', entryId: id, on: new Date(Date.parse(`${neededBy}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10) }, { ...plan, dependencies: plan.dependencies.map((d) => ({ ...d, title: `${title.replace(/\.$/, '')}.` })) })!;
    expect(on(49).late?.words).toBe(', 49 days late');
    expect(on(0).late).toBeUndefined();
    // The sentence has the only full stop.
    expect(on(0).entry?.words).toBe(title.replace(/\.$/, ''));
  });

  it('says so when its record has gone from the plan', () => {
    expect(lineOf('en', w, { kind: 'defer', taskId: 'gone' }, plan)).toBe(w.says.gone);
    expect(partsOf('en', w, { ...overlap, linkId: 'gone' }, plan)).toBeNull();
  });

  it('gives an option its name, never longer than a name may be', () => {
    const long = { ...plan, schedule: { ...plan.schedule, tasks: plan.schedule.tasks.map((t) => ({ ...t, name: `${t.name} ${'for every clinic that joins '.repeat(6)}` })) } };
    for (const locale of ['en', 'ar'] as const)
      for (const kind of KINDS)
        for (const p of [plan, long]) {
          const name = nameOf(locale, words(locale), [newChange(kind, p)!], p);
          expect(name.length, `${locale} ${kind}`).toBeLessThanOrEqual(80);
          expect(name).not.toMatch(/[\u2060\u2066-\u2069]/);
        }
  });

  it('is named by its kind and its record where its sentence is too long, and by the way it goes', () => {
    const name = `Agree the ${'very '.repeat(8)}long list`;
    const long = { ...plan, schedule: { ...plan.schedule, tasks: plan.schedule.tasks.map((t) => (t.id === taskOf('Build appointment booking').id ? { ...t, name } : t)) } };
    const { id, duration } = taskOf('Build appointment booking');
    const named = (days: number) => nameOf('en', w, [{ kind: 'duration', taskId: id, days }], long);
    expect([named(duration + 5), named(duration - 5)]).toEqual([`Longer task: ${name}`, `Shorter task: ${name}`]);
  });

  it('reads a number in either script', () => {
    expect(western('١٢٠ ۴۵ 6')).toBe('120 45 6');
  });
});

describe('the handle', () => {
  const holdOf = (change: WhatIfChange, id?: Hold['id']) => {
    const { holds } = tried(change);
    return id ? holds.find((h) => h.id === id)! : holds[0]!;
  };

  it('stands where the change has it, and gives the value back from its place', () => {
    for (const kind of KINDS) {
      const change = newChange(kind, plan)!;
      for (const hold of tryOf(change, plan, of(change))?.holds ?? []) {
        expect(hold.at, `${kind} within`).toBeGreaterThanOrEqual(hold.from);
        expect(hold.at, `${kind} within`).toBeLessThanOrEqual(hold.to);
        expect(Math.round(hold.valueAt(hold.placeOf(hold.value))), kind).toBe(hold.value);
        expect(hold.set(hold.value), kind).toEqual(change);
      }
    }
  });

  it('has its whole stretch inside the drawing, also for work that ended or should have begun long ago', () => {
    const parents = new Set(plan.schedule.tasks.map((t) => t.parentId));
    const work = plan.schedule.tasks.filter((t) => t.duration > 0 && !parents.has(t.id));
    const changes: WhatIfChange[] = [
      ...KINDS.map((kind) => newChange(kind, plan)!),
      ...work.flatMap((t): WhatIfChange[] => [{ kind: 'duration', taskId: t.id, days: 1 }, { kind: 'duration', taskId: t.id, days: t.duration + 5 }]),
      ...plan.assumptions.filter((a) => a.taskId).map((a): WhatIfChange => ({ kind: 'assumption', entryId: a.id, days: 5 })),
    ];
    for (const change of changes)
      for (const phone of [false, true]) {
        const at = tryOf(change, plan, of(change), { phone });
        for (const hold of at?.holds ?? []) {
          expect(hold.from, JSON.stringify(change)).toBeGreaterThanOrEqual(at!.from);
          expect(hold.to, JSON.stringify(change)).toBeLessThanOrEqual(at!.to);
        }
      }
  });

  it('stands at the end of the work it makes longer, and at the start of the work it puts later', () => {
    const now = (change: WhatIfChange) => tried(change).rows.at(-1)!.bars.find(({ kind }) => kind === 'now')!;
    for (const change of [{ kind: 'duration', taskId: taskOf('Client review of the design').id, days: 15 }, { kind: 'assumption', entryId: plan.assumptions[1]!.id, days: 10 }] satisfies WhatIfChange[]) expect(holdOf(change).at, change.kind).toBe(now(change).to);
    const later: WhatIfChange = { kind: 'start', taskId: taskOf('Build appointment booking').id, on: '2027-04-18' };
    expect(holdOf(later).at).toBe(now(later).from);
    expect(read(meansOf({ w, locale: 'en', plan, result: of({ kind: 'assumption', entryId: plan.assumptions[1]!.id, days: 10 }) }, { kind: 'assumption', entryId: plan.assumptions[1]!.id, days: 10 }))).toBe('That task ends 14 days later than it would.');
  });

  it('stands at the end of work under way too, where what is left of it ends from today', () => {
    const begun = plan.schedule.tasks.filter((t) => t.percentComplete > 0 && t.percentComplete < 100 && t.duration > 0 && !plan.schedule.tasks.some((x) => x.parentId === t.id));
    expect(begun.length).toBeGreaterThan(1);
    for (const { id, name, duration } of begun) {
      const at = (days: number): WhatIfChange => ({ kind: 'duration', taskId: id, days });
      const end = (made: ReturnType<typeof tried>) => made.rows[0]!.bars.find(({ kind }) => kind === 'now')!.to;
      for (const days of [1, duration, duration + 4, duration + 15]) {
        const [there, ahead] = [tried(at(days)), tryOf(at(days), plan, of(at(duration)), { worked: at(duration) })!];
        expect(there.holds[0]!.at, `${name}, ${days}`).toBe(end(there));
        expect([ahead.holds[0]!.at, end(ahead)], `${name}, ${days}, before it is worked out`).toEqual([end(there), end(there)]);
        expect(there.holds[0]!.valueAt(there.holds[0]!.at), `${name}, ${days}`).toBe(days);
      }
    }
  });

  it('takes the work under it along before the days are worked out, to where they are then', () => {
    const [review, booking] = [taskOf('Client review of the design').id, taskOf('Build appointment booking').id];
    const pairs: [WhatIfChange, WhatIfChange][] = [
      [{ kind: 'duration', taskId: review, days: 12 }, { kind: 'duration', taskId: review, days: 21 }],
      [{ kind: 'duration', taskId: review, days: 21 }, { kind: 'duration', taskId: review, days: 3 }],
      [{ kind: 'assumption', entryId: plan.assumptions[1]!.id, days: 10 }, { kind: 'assumption', entryId: plan.assumptions[1]!.id, days: 25 }],
      [{ kind: 'start', taskId: booking, on: '2027-04-18' }, { kind: 'start', taskId: booking, on: '2027-05-09' }],
    ];
    for (const [worked, change] of pairs) {
      const [ahead, there] = [tryOf(change, plan, of(worked), { worked })!, tried(change)];
      const its = ({ rows, holds }: typeof there) => [rows.map(({ bars }) => bars.filter(({ kind }) => kind === 'now').map(({ from, to }) => [from, to])), holds.map(({ value, at }) => [value, at])];
      // A start is held to the engine's own days off, so the length it has from there can differ by them until it is worked out.
      if (change.kind === 'start') expect(ahead.rows[0]!.bars.at(-1)!.from).toBe(there.rows[0]!.bars.at(-1)!.from);
      else expect(its(ahead), `${worked.kind} ${JSON.stringify(change)}`).toEqual(its(there));
      expect(ahead.holds.map(({ at }) => at)).toEqual(there.holds.map(({ at }) => at));
    }
  });

  it('leaves the end of the work unsaid until it is worked out', () => {
    const at = (days: number): WhatIfChange => ({ kind: 'duration', taskId: taskOf('Client review of the design').id, days });
    const about = { w, locale: 'en' as const, plan, result: of(at(12)) };
    expect(read(standsAt(about, at(12), 'days', 12).heard)).toBe('12 working days, to 6 April');
    expect(read(standsAt(about, at(21), 'days', 21, true).heard)).toBe('21 working days');
  });

  it('has none where work can only be moved out, or a week is pressed day by day', () => {
    expect(tried(newChange('defer', plan)!).holds).toEqual([]);
    expect(tryOf(newChange('weekdays', plan)!, plan, of(newChange('weekdays', plan)!))).toBeNull();
  });

  it('never puts the second task before what is done of the first', () => {
    const hold = holdOf(overlap);
    const done = plan.schedule.tasks.find((t) => t.id === overlap.fromTaskId)!.percentComplete;
    expect([hold.min, hold.max]).toEqual([done, 100]);
    expect(isoOfDay(Math.floor(hold.placeOf(done)))).toBe(plan.today);
  });

  it('goes from one mark to the next, and stops at its ends', () => {
    const hold = { min: 45, max: 100, value: 52, fine: 1 };
    expect(stepped(hold, 5)).toBe(55);
    expect(stepped(hold, -5)).toBe(50);
    expect(stepped(hold, 1)).toBe(53);
    expect(stepped({ ...hold, value: 98 }, 5)).toBe(100);
    expect(stepped({ ...hold, value: 46 }, -5)).toBe(45);
    expect([roundStep(240_000), roundStep(100_000), roundStep(3)]).toEqual([5000, 2000, 1]);
  });

  it('keeps the two ends of days off in their order', () => {
    const change = newChange('daysOff', plan) as Extract<WhatIfChange, { kind: 'daysOff' }>;
    const after = dayNumber(change.to) + 7;
    expect(holdOf(change, 'offFrom').set(after)).toEqual({ ...change, from: isoOfDay(after), to: isoOfDay(after) });
    const before = dayNumber(change.from) - 3;
    expect(holdOf(change, 'offTo').set(before)).toEqual({ ...change, from: isoOfDay(before), to: isoOfDay(before) });
  });

  it('is said with the day it comes to, in both languages', () => {
    for (const locale of ['en', 'ar'] as const) {
      const about = { w: words(locale), locale, plan, result: of(overlap) };
      for (const kind of KINDS) {
        const change = newChange(kind, plan)!;
        const result = of(change);
        expect(meansOf({ ...about, result }, change) ?? '', `${locale} ${kind}`).not.toMatch(/[{}]|undefined/);
        for (const hold of tryOf(change, plan, result)?.holds ?? []) {
          const said = standsAt({ ...about, result }, change, hold.id, hold.value);
          for (const line of [handleOf(about, change, hold.id), said.heard, said.title, said.note ?? '']) expect(line, `${locale} ${kind}`).not.toMatch(/[{}]|undefined/);
        }
      }
    }
  });
});

describe('the day a task reaches a share', () => {
  const cal = calendarOf(plan);
  const at = { today: '2027-03-10', start: '2027-02-21', finish: '2027-03-25' };

  it('is today for what is done already, and the working day after its last for all of it', () => {
    expect(reaches(at, 40, 40, cal)).toBe('2027-03-10');
    expect(reaches(at, 40, 20, cal)).toBe('2027-03-10');
    expect(reaches(at, 40, 100, cal)).toBe(cal.addWorkdays('2027-03-25', 1));
  });

  it('is where the engine starts the work that follows', () => {
    for (const percent of [50, 60, 75, 90]) {
      const change = { ...overlap, percent };
      const result = of(change);
      const from = plan.schedule.tasks.find((t) => t.id === change.fromTaskId)!;
      const [first, next] = [result.tasks.find((t) => t.taskId === from.id)!, result.tasks.find((t) => t.taskId === taskOf('Build appointment booking').id)!];
      expect(reaches({ today: plan.today, start: first.start, finish: first.finish }, from.percentComplete, percent, cal), `${percent}%`).toBe(next.start);
    }
  });
});

describe('side by side', () => {
  const option = (changes: WhatIfChange[], p = plan): SideOption => {
    const result = workOutScenario(p, changes, 'plan', undefined, { chances: false });
    const { milestones, unlinked } = changeDates(p, changes, result);
    return { milestones, unlinked, money: result.money };
  };
  const at = (locale: Locale, base: 'plan' | 'pace' = 'plan') => ({ w: words(locale), m: locale === 'ar' ? ar : en, locale, base, today: plan.today, plan });
  const daysOff: WhatIfChange = { kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' };

  it('has a line for each date and sum that differs, and one sentence for what is alike', () => {
    const { rows, alike } = setApart(at('en'), [option([]), option([overlap]), option([daysOff])]);
    const goLive = rows.find((row) => row.name === 'Go-live')!;
    expect(goLive.cells.map((cell) => [read(cell.words), cell.late])).toEqual([
      ['26 Sep', true],
      ['31 Aug', false],
      ['3 Oct', true],
    ]);
    expect(goLive.cells[1]!.met).toBe(true);
    for (const row of rows) expect(row.cells.slice(1).some((cell) => !cell.same), row.name).toBe(true);
    expect(read(alike.join(' '))).toContain('SAR 3,908,653.85');
  });

  it('says why a sum has no figure rather than leaving it out', () => {
    const { alike } = setApart(at('en'), [option([]), option([overlap])]);
    expect(alike).toContain('Delay penalty: not counted until its date is named.');
    const unread: WhatIfPlan = { ...plan, penalties: [], payments: [], unread: { payments: 'fee', instalments: [], penalties: 'fee' } };
    const none = setApart(at('ar'), [option([], unread), option([overlap], unread)]);
    expect(none.alike.join(' ')).toContain(ar.whatIf.compare.paymentsUnread.fee);
    expect(none.alike.join(' ')).toContain(ar.whatIf.compare.penaltyUnread.fee);
    const nothing: WhatIfPlan = { ...unread, unread: { payments: 'terms', instalments: [], penalties: 'none' } };
    const bare = setApart(at('en'), [option([], nothing), option([overlap], nothing)]).alike;
    expect(bare).toEqual(expect.arrayContaining(['No payment term is confirmed.', 'No delay penalty is confirmed.']));
  });

  it('gives no day to a milestone that no work leads to, whichever of them leaves it so', () => {
    const { id, name } = plan.schedule.tasks.find((t) => t.name === 'Integration complete')!;
    const apart: WhatIfPlan = { ...plan, schedule: { ...plan.schedule, links: plan.schedule.links.filter((l) => l.successorId !== id) } };
    const always = setApart(at('en'), [option([], apart), option([daysOff], apart)]);
    expect(always.rows.map((row) => row.name)).not.toContain(name);
    expect(read(always.alike[0]!)).toBe('No work leads to Integration complete yet.');
    // Of one that work leads to until a change takes it away, the plan as it is still says when.
    const asIs = option([]);
    const gone = { ...asIs, milestones: asIs.milestones.filter((m) => m.taskId !== id), unlinked: asIs.milestones.filter((m) => m.taskId === id) };
    const { rows, alike } = setApart(at('en'), [asIs, gone]);
    expect(rows.find((row) => row.name === name)!.cells.map((cell) => read(cell.words))).toEqual(['30 May', 'No work leads to it yet']);
    expect(alike.join(' ')).not.toContain('No work leads');
  });

  it('reads every date at the pace so far when that is chosen, and says nothing of nothing', () => {
    const [plain, paced] = [setApart(at('en'), [option([]), option([overlap])]), setApart(at('en', 'pace'), [option([]), option([overlap])])];
    const goLive = (rows: typeof plain.rows) => rows.find((row) => row.name === 'Go-live')!.cells[0]!.words;
    expect(goLive(paced.rows)).not.toBe(goLive(plain.rows));
    expect(setApart(at('en'), [])).toEqual({ rows: [], alike: [] });
  });
});

describe('what was tried and isn’t kept', () => {
  const draft = (key: string, kind: WhatIfChangeKind = 'overlap') => ({ key, changes: [newChange(kind, plan)!], name: null, rehearsal: null });

  it('stays until it is let go, each project’s apart from the others', () => {
    keepTries('a', (was) => withDraft(withDraft(was, draft('1')), draft('2')));
    expect(triesOf('a').drafts.map(({ key }) => key)).toEqual(['1', '2']);
    expect(triesOf('b').drafts).toEqual([]);
    expect(nextKey(triesOf('a'))).toBe('3');
    keepTries('a', (was) => withoutDraft(withDraft(was, draft('1', 'daysOff')), '2'));
    expect(triesOf('a').drafts.map(({ key, changes }) => [key, changes[0]!.kind])).toEqual([['1', 'daysOff']]);
  });

  it('keeps an edit beside the kept one until it is put back', () => {
    keepTries('c', (was) => withEdit(was, 'x', { changes: [overlap], version: 3 }));
    expect(triesOf('c').edits.x?.version).toBe(3);
    keepTries('c', (was) => withEdit(was, 'x', null));
    expect(triesOf('c').edits).toEqual({});
    keepTries('c', (was) => withMoved(was, 'x', { tasks: 14, undo: () => undefined }));
    expect(triesOf('c').moved.x?.tasks).toBe(14);
  });

  const pushed: WhatIfChange = { ...overlap, percent: 90 };
  const saved = { id: 'x', version: 4 };

  it('lets go of what was sent and nothing else: a change made while it was saved stays, over the version there is now', () => {
    keepTries('d', (was) => withEdit(was, 'x', { changes: [overlap], version: 3 }));
    const sent = triesOf('d').edits.x!.changes;
    expect(withSent(triesOf('d'), { id: 'x', key: 'x' }, sent, saved).edits).toEqual({});
    keepTries('d', (was) => withEdit(was, 'x', { changes: [pushed], version: 3 }));
    expect(withSent(triesOf('d'), { id: 'x', key: 'x' }, sent, saved).edits).toEqual({ x: { changes: [pushed], version: 4 } });
  });

  it('does the same for a new change, which has a record from then on, also under a hand that still holds it', () => {
    const first = draft('1');
    const sent = first.changes;
    keepTries('e', (was) => withDraft(was, first));
    expect(withSent(triesOf('e'), { id: null, key: '1' }, sent, saved)).toMatchObject({ drafts: [], edits: {} });
    keepTries('e', (was) => withHand(was, first, [pushed], true));
    expect(triesOf('e').drafts).toEqual([{ ...first, changes: [pushed] }]);
    const after = withSent(triesOf('e'), { id: null, key: '1' }, sent, saved);
    expect(after).toMatchObject({ drafts: [], edits: { x: { changes: [pushed], version: 4 } } });
    const further: WhatIfChange = { ...overlap, percent: 70 };
    expect(withHand(after, first, [further], true)).toMatchObject({ drafts: [], edits: { x: { changes: [further], version: 4 } } });
    // The same address again is another change.
    expect(withHand(after, first, [further], false)).toMatchObject({ drafts: [{ key: '1', changes: [further] }], edits: { x: { changes: [pushed] } } });
  });

  it('makes what was changed while it went into the plan a change of its own', () => {
    keepTries('f', (was) => withEdit(was, 'x', { changes: [pushed], version: 4 }));
    expect(withRest(triesOf('f'), 'x')).toMatchObject({ edits: {}, drafts: [{ key: '1', changes: [pushed] }] });
    expect(withRest(triesOf('f'), 'y')).toBe(triesOf('f'));
  });
});
