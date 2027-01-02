import { describe, expect, it } from 'vitest';
import { chancesSaid, slipText, type SlipBit } from '@almodeer/i18n';
import { areasOf, askOf, checkedOf, countAreas, datesOf, finishOf, healthAt, heldOver, isDated, linesOf, lowAmong, methodOf, releasesOf, standsFirst, viewsOf } from './compose';
import type { HealthSeen } from './contract';
import { lineOf, titleOf } from './words';
import { budgetOf, CHANCES, empty, LOAD, MIXED_EARLY, MIXED_FORECAST, OUTSIDE, PACE, PAST, RECORDS, seenOf, SPRINT_FORECAST, SPRINTS, RELEASES, TOO_EARLY, UNLINKED } from './test/portal';

/** The words alone: spaces that hold a pair together and the marks that isolate a name are not read. */
const plain = (words: string) => words.replaceAll('\u00a0', ' ').replace(/[\u2060\u2066-\u2069]/g, '');
const said = (bits: readonly SlipBit[] | null | undefined) => plain(slipText(bits ?? []));
const at = (seen: HealthSeen) => healthAt('en', seen);
const area = (seen: HealthSeen, domain: string) => areasOf(at(seen), seen.rings).find((one) => one.domain === domain)!;

describe('the seven areas', () => {
  const seen = seenOf();

  it('stand the worst first, each with its checks and the one its reason comes from', () => {
    const areas = areasOf(at(seen), seen.rings);
    expect(areas).toHaveLength(7);
    expect(areas[0]).toMatchObject({ domain: 'schedule', name: 'Schedule' });
    const order = ['late', 'attention', 'fine', 'no_data'];
    expect(areas.map(({ checks }) => checks[0]!.state)).toEqual([...areas.map(({ checks }) => checks[0]!.state)].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    expect(areas[0]!.lead?.key).toBe('finish_after_contract');
    expect(areas.at(-1)).toMatchObject({ domain: 'governance', lead: null });
  });

  it('are counted by those that need attention', () => {
    expect(countAreas(areasOf(at(seen), seen.rings))).toEqual({ of: 7, troubled: 6, judged: 7, whole: 0 });
  });

  it('are said to be in order only with something recorded for each of their measures', () => {
    const governance = area(seen, 'governance');
    expect(governance).toMatchObject({ lead: null, little: false, said: '1 of 2 measures is fine' });
    expect(governance.silent.map(({ key }) => key)).toEqual(['changes_unsent']);
    expect([titleOf(at(seen), seen, governance), lineOf(at(seen), seen, governance)]).toEqual(['No change is recorded yet', '1 of 2 measures is fine. No change is recorded yet']);
    const whole = seenOf({ requests: [{ id: 'q1', title: 'Add a page for family members', status: 'sent', assessBy: null }] });
    const ordered = area(whole, 'governance');
    expect(ordered.silent).toEqual([]);
    expect([titleOf(at(whole), whole, ordered), lineOf(at(whole), whole, ordered)]).toEqual(Array(2).fill('Decisions and changes are in order'));
    expect(countAreas(areasOf(at(whole), whole.rings)).whole).toBe(1);
    // One with nothing recorded at all says so once.
    const none = empty();
    expect(lineOf(at(none), none, area(none, 'governance'))).toBe('No decision is recorded yet');
  });

  it('stand with the two worst before the others, and with none of them first while none needs attention', () => {
    const areas = areasOf(at(seen), seen.rings);
    const { lead, next, others } = standsFirst(at(seen), areas, seen);
    expect([lead, next, ...others]).toEqual(areas);
    const judged = areas.map((one) => ({ ...one, lead: null, little: false }));
    expect(standsFirst(at(seen), judged, seen)).toEqual({ lead: null, next: null, others: judged });
    const one = areas.map((area, i) => ({ ...area, lead: i ? null : area.lead }));
    expect(standsFirst(at(seen), one, seen)).toMatchObject({ lead: { domain: 'schedule' }, next: null });
  });

  it('start with what has to be recorded first where too little is, and ask nothing of a project that is over', () => {
    const none = empty();
    const areas = areasOf(at(none), none.rings);
    expect(standsFirst(at(none), areas, none)).toMatchObject({ lead: { domain: 'schedule' }, next: null });
    expect(standsFirst(at(none), areas, { ...none, archived: true }).lead).toBeNull();
    expect(standsFirst(at(none), areas, { ...none, running: false }).lead).toBeNull();
  });

  it('say nothing of an empty project but that too little is recorded', () => {
    const none = empty();
    const schedule = area(none, 'schedule');
    expect(schedule).toMatchObject({ little: true, lead: null });
    expect(askOf(at(none), schedule, none)).toEqual({ words: 'Open the contract’s dates', opens: { href: '/plan/contract?view=dates' } });
  });
});

describe('the tiles of the other areas', () => {
  const others = (recorded: number, little: number) => Array.from({ length: recorded + little }, (_, i) => ({ little: i >= recorded }));
  it('stand two to a row at the end where nothing is recorded of them', () => {
    expect(lowAmong(others(3, 2))).toBe(2);
    expect(lowAmong(others(0, 6))).toBe(6);
  });
  it('fill the row of those before them first', () => {
    expect(lowAmong(others(2, 3))).toBe(2);
    expect(lowAmong(others(4, 1))).toBe(0);
  });
  it('never leave one with a row to itself', () => {
    expect(lowAmong(others(2, 4))).toBe(0);
    expect(lowAmong(others(0, 5))).toBe(0);
  });
});

describe('what is wrong in an area', () => {
  it('draws every contract date that lands late, by its day', () => {
    const dates = datesOf(area(seenOf(), 'schedule'));
    expect(dates.map(({ id }) => id)).toEqual(['design', 'integration', 'hosting', 'uat', 'tested', 'golive']);
    expect(dates[3]!.due).toEqual({ on: '2027-06-15', or: '2027-06-22', off: null });
    expect(dates[2]!.due, 'the contract’s own day, a Saturday').toEqual({ on: '2027-05-13', or: null, off: { on: '2027-05-15', by: '2027-05-13', holiday: false } });
  });

  it('leaves out a milestone that was delivered and waits for its answer: it is not late', () => {
    const seen = seenOf({ contractDates: RECORDS.contractDates.map((one) => (one.taskId === 'design' ? { ...one, delivered: { on: '2027-03-05', daysAfter: 0 } } : one)) });
    expect(datesOf(area(seen, 'schedule')).map(({ id }) => id)).not.toContain('design');
  });

  it('puts what is late first, by its date, then what has no date', () => {
    const seen = seenOf();
    const lines = linesOf(at(seen), area(seen, 'risk'));
    expect(lines.map(({ on, late }) => [on, late && plain(late)])).toEqual([
      ['2027-01-10', '59 days late'],
      ['2027-03-01', '9 days late'],
      [null, null],
      [null, null],
    ]);
    expect(lines.every(isDated)).toBe(true);
    expect(plain(lines[3]!.notes.join())).toBe('A risk with no response and no review date');
  });

  it('gives a row the contract’s own day where that is a day off, and leaves it as late as it was', () => {
    const off = { on: '2027-03-06', by: '2027-03-04', holiday: false };
    const owed = (more: { off?: typeof off }) => seenOf({ owedToClient: [{ taskId: 'design', name: 'Solution design accepted', late: true, due: '2027-03-04', otherDue: null, reasons: ['overdue'], ...more }] });
    const row = (seen: HealthSeen) => linesOf(at(seen), area(seen, 'stakeholders')).find(({ id }) => id === 'task design')!;
    expect(row(owed({ off }))).toEqual({ ...row(owed({})), off });
    expect(row(owed({ off })).late).toBe('6 days late');
  });

  it('says one party once, with everything that is said of it', () => {
    const seen = seenOf();
    const parties = linesOf(at(seen), area(seen, 'stakeholders')).filter(({ id }) => id.startsWith('party'));
    expect(parties.map(({ name }) => name)).toEqual(['Qamar Health Cluster', 'Bayan Hosting']);
    // The one that went quiet can be written to from its row, though what it is said of first is another check. The other is only missing a message.
    expect(parties.map(({ act }) => act && plain(act.words))).toEqual(['Write to Qamar Health Cluster', null]);
    expect(parties[0]!.act!.opens).toEqual({ href: expect.stringMatching(/^\/run\/not-heard\?party=/) });
    const closing = { ...seen, running: false };
    expect(linesOf(at(closing), area(closing, 'stakeholders')).some(({ act }) => act)).toBe(false);
    expect(parties[0]!.notes.map(plain)).toContain('Last word on 17 February');
  });

  it('finds whoever holds more than this week or the next, in the plan’s order', () => {
    // Dana’s third week is over too, but the check looks at two.
    expect(heldOver(LOAD).map(({ name }) => name)).toEqual(['Sami Odeh', 'Tariq Habib']);
  });

  it('is settled by one act: where the whole of it is settled, or its first record', () => {
    const seen = seenOf();
    const ask = (domain: string) => askOf(at(seen), area(seen, domain), seen);
    expect(ask('schedule')).toEqual({ words: 'See what moves the dates', opens: { href: '/plan' } });
    expect(ask('risk')).toEqual({ words: 'Check the first one', opens: { href: '/plan/risks?view=raid&entry=a1' } });
    expect(ask('resources')).toMatchObject({ opens: { href: '/run/tasks?view=workload' } });
    expect(ask('finance')).toEqual({ words: 'Open Budget', opens: { href: '/plan/budget' } });
    expect(ask('governance')).toBeNull();
  });

  it('asks nothing of an archived project, and a closing one for no date to set', () => {
    const risks = { assumptions: null, risks: RECORDS.risks!.map((one) => ({ ...one, hasResponse: true })) };
    const closing = seenOf(risks, { running: false });
    expect(askOf(at(closing), area(closing, 'risk'), closing)).toEqual({ words: 'Open Risks', opens: { href: '/plan/risks' } });
    const running = seenOf(risks);
    expect(askOf(at(running), area(running, 'risk'), running)?.words).toBe('Complete the first one');
    const archived = seenOf(risks, { running: false, archived: true });
    expect(askOf(at(archived), area(archived, 'risk'), archived)).toBeNull();
    const over = { ...empty(), running: false };
    expect(askOf(at(over), area(over, 'schedule'), over)).toBeNull();
    expect(area(over, 'schedule').little).toBe(true);
    expect(checkedOf(at(over), area(over, 'schedule'), over).map(({ words }) => said(words)).join()).not.toContain('yet');
  });
});

describe('the finish', () => {
  const of = (seen: HealthSeen) => finishOf(at(seen), seen);

  it('is a sum a person can redo, beside the date if the rest goes to plan', () => {
    const { pace, plan, said: words } = of(seenOf());
    expect(words).toBeNull();
    expect(pace!.sum).toEqual({ terms: '142 × 50 ÷ 36.5', comes: '194.5 working days' });
    expect(said(pace!.told)).toContain('That is 195 working days from today, to 8 December, 99 days late.');
    expect([plan!.name, said(plan!.told)]).toEqual(['If the rest goes to plan', '26 September, 26 days late']);
  });

  it('gives no sum where it follows the releases, and says how each comes about', () => {
    const { pace, follows } = of(seenOf({}, { forecast: SPRINT_FORECAST }));
    expect([pace!.sum, said(pace!.told)]).toEqual([null, '29 September, 29 days late']);
    expect(follows).toHaveLength(2);
  });

  it('gives the pace of the work done step by step beside the releases, and what is counted as planned until it can be measured', () => {
    const steps = 'Each step-by-step task left takes its days divided by 0.70, as 21 of the 30 days of that work planned by today are done.';
    const mixed = seenOf({}, { forecast: MIXED_FORECAST });
    expect(of(mixed).follows).toHaveLength(3);
    expect(plain(of(mixed).follows[2]!)).toBe(steps);
    const { finish } = methodOf(at(mixed), mixed);
    expect(plain(finish!.parts[0]!.body)).toBe('Of the 30 days of work planned by today in step-by-step work, 21 got done. Each step-by-step task left goes at that pace. The work in each release lasts until that release is likely done.');
    // One of the two is enough for a date, and what stands for the other is said.
    const half = seenOf({}, { forecast: { ...MIXED_FORECAST, pace: null, agile: { ...MIXED_FORECAST.agile!, tooEarly: ['pace'] } } });
    expect(plain(of(half).follows[2]!)).toBe('Each step-by-step task left takes the days planned for it. The pace of the step-by-step work is measured once enough of it was due by today.');
    const early = seenOf({}, { forecast: MIXED_EARLY });
    expect(plain(of(early).said!)).toBe('Done per sprint is measured once three sprints have closed. The pace of the step-by-step work is measured once enough of it was due by today.');
  });

  it('is a fact once it is finished, or was delivered and waits: nothing else is forecast of it', () => {
    const finished = seenOf({}, { running: false, forecast: { ...PACE, case: 'finished', likely: null, pace: null, needed: null, against: null, done: { on: '2027-09-05', days: 5 }, chances: CHANCES } });
    const delivered = seenOf({}, { forecast: { ...PACE, delivered: { on: '2027-03-05', daysAfter: 0 }, chances: CHANCES } });
    for (const [seen, title] of [
      [finished, 'When it finished'],
      [delivered, 'What was delivered'],
    ] as const) {
      expect(of(seen)).toMatchObject({ title, pace: null, plan: null });
      expect(viewsOf(at(seen), seen).chances).toBeNull();
      expect(methodOf(at(seen), seen)).toEqual({ finish: null, chances: null });
    }
    expect(plain(of(delivered).said!)).toContain('5 March');
  });

  it('says what is missing before the pace can be measured', () => {
    expect(of(seenOf({}, { forecast: TOO_EARLY })).said).toBeTruthy();
    expect(of(empty()).said).toBeTruthy();
  });

  it('gives no day while no work leads to go-live, and offers the way to put that right', () => {
    const seen = seenOf({ contractDates: RECORDS.contractDates.map((d) => (d.key ? { ...d, expected: null } : { ...d, expected: d.due })) }, { forecast: UNLINKED });
    expect(of(seen)).toMatchObject({ pace: null, plan: null, follows: [], act: { words: 'Choose what go-live waits for', opens: { task: 'golive', part: 'order' } } });
    expect(plain(of(seen).said!)).toBe('No work leads to go-live yet. The contract asks for 31 August 2027 (Clause 4.1). The work ends on 30 November 2027 if the rest goes to plan.');
    expect(methodOf(at(seen), seen)).toEqual({ finish: null, chances: null });
    // The dates ahead aren't said to be kept while nothing says when go-live is.
    const checked = checkedOf(at(seen), area(seen, 'schedule'), seen);
    expect(checked.find(({ key }) => key === 'finish_after_contract')).toMatchObject({ state: 'none', words: [{ words: 'No work leads to go-live yet' }] });
    expect(checked.find(({ key }) => key === 'dates_expected_missed')).toMatchObject({ state: 'none', words: [{ words: 'The plan can say which dates land late once every contract milestone has work before it' }] });
    // It is counted with the milestones that have no work before them, and a press on it opens what it waits for.
    expect(checked.find(({ key }) => key === 'dates_unlinked')!.words).toEqual([{ words: 'One contract milestone has no work before it yet' }]);
    expect(linesOf(at(seen), area(seen, 'schedule')).filter(({ opens }) => opens && 'part' in opens).map(({ name, opens }) => [name, opens])).toEqual([['Go-live', { task: 'golive', part: 'order' }]]);
    const bare = seenOf({}, { forecast: { ...UNLINKED, unlinked: { workEnds: null, work: false } } });
    expect(of(bare).act).toEqual({ words: 'Add a task', opens: { href: '/plan/schedule?add=task' } });
    expect(of({ ...bare, running: false }).act).toBeNull();
  });

  it('waits for eight stretches and three finished projects, and says how many there are', () => {
    const { chances, past, early } = viewsOf(at(seenOf()), seenOf());
    expect([chances, past]).toEqual([null, null]);
    expect(early.map(({ key, have, need }) => [key, have, need])).toEqual([
      ['chances', 5, 8],
      ['past', OUTSIDE.n, 3],
    ]);
  });

  it('counts the stretches that end by the contract’s date, and offers them all', () => {
    const { chances, past, early } = viewsOf(at(seenOf()), seenOf({}, { forecast: { ...PACE, chances: CHANCES }, outside: PAST }));
    expect([chances!.of.m, chances!.of.k]).toEqual([2, 9]);
    expect(plain(chancesSaid('en', chances!.of)!.said)).toMatch(/^2 of 9 make /);
    expect(chances!.show).toBe('Show the 9 stretches');
    expect(plain(past!.said)).toContain('3 finished after their first baseline');
    expect(early).toEqual([]);
  });

  it('gives each release its milestone’s date, its likely one, and how sure that is', () => {
    const seen = seenOf({}, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: RELEASES });
    const [first] = releasesOf(at(seen), seen);
    expect(first).toMatchObject({ due: '2027-06-15', href: '/plan/backlog/releases/1' });
    expect(said(first!.stands)).toBe('Likely 4 July, 19 days late');
    expect(first!.soFar.map(plain)).toEqual(['40 of 124 points done']);
    expect(plain(first!.chances!.said)).toMatch(/^2 of 6 make 15 June\. Slowest: /);
    expect(first!.chances!.stones).toEqual(['done', 'done', 'open', 'open', 'open', 'open']);
    expect(first!.basis).toBe('Counted as if every sprint from now went like each of the last 6.');
  });

  it('gives the contract’s own day where a release’s or go-live’s is a day off, and counts from the working day', () => {
    const off = { on: '2027-06-19', by: '2027-06-17', holiday: false };
    const due = { ...RELEASES[0]!, milestone: { ...RELEASES[0]!.milestone!, due: '2027-06-17', off } };
    const forecast = { ...SPRINT_FORECAST, releaseChances: SPRINT_FORECAST.releaseChances!.map((one) => (one.releaseId === due.id ? { ...one, due: '2027-06-17' } : one)) };
    const seen = seenOf({}, { agile: SPRINTS, forecast, releases: [due] });
    const [first] = releasesOf(at(seen), seen);
    expect(first).toMatchObject({ due: '2027-06-17', off });
    expect(said(first!.stands)).toBe('Likely 4 July, 17 days late');
    expect(plain(first!.chances!.said)).toMatch(/^2 of 6 make 19 June \(a Saturday, so by 17 June\)\. Slowest: /);
  });
});

it('counts the cost of nothing where the budget has no costs', () => {
  const seen = seenOf({}, { budget: budgetOf({ spentMinor: 0n, earnedMinor: 0n, costs: 0, costsTo: null }) });
  expect(area(seen, 'finance').lead).toBeNull();
});
