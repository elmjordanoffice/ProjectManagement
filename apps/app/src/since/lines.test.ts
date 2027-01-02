import { describe, expect, it } from 'vitest';
import { ISOLATE_END, ISOLATE_START, movedText } from '@almodeer/i18n';
import { lineWords, movedOf, shownLines, sinceOpen, withoutOpened, type SinceLineView, type SinceView } from './lines';

const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '');
const RIYADH = 'Asia/Riyadh';
const line = (id: string, extra: Partial<SinceLineView> = {}): SinceLineView =>
  ({ id, at: '2026-12-11T10:05:00.000Z', day: '2027-03-10', who: 'Hana Aziz', opens: { task: 't1' }, kind: 'task_comment', task: 'Write the solution design document', ...extra }) as SinceLineView;

describe('where a line opens', () => {
  it('opens a task’s sheet for those who read the Schedule, and a guest’s commitments for a client or vendor representative', () => {
    expect(sinceOpen({ task: 't1' }, 'team')).toEqual({ task: 't1' });
    expect(sinceOpen({ task: 't1' }, 'sponsor')).toEqual({ task: 't1' });
    expect(sinceOpen({ task: 't1' }, 'client_rep')).toEqual({ href: '/run/commitments' });
  });

  it('opens each other item where it lives', () => {
    expect(sinceOpen({ mine: true }, 'team')).toEqual({ href: '/run/tasks?view=mine' });
    expect(sinceOpen({ status: true }, 'observer')).toEqual({ href: '/report' });
    expect(sinceOpen({ status: true }, 'sponsor')).toEqual({ href: '/sponsor' });
    expect(sinceOpen({ entry: 'e1' }, 'manager')).toEqual({ href: '/plan/risks?entry=e1' });
    expect(sinceOpen({ decision: 'd1' }, 'sponsor')).toEqual({ href: '/run/decisions/d1' });
    expect(sinceOpen({ report: 'r1' }, 'team')).toEqual({ href: '/report/reports/r1' });
    expect(sinceOpen({ document: 'o1' }, 'client_rep')).toEqual({ href: '/plan/documents/outgoing/o1' });
    expect(sinceOpen({ budget: true }, 'manager')).toEqual({ href: '/plan/budget' });
    expect(sinceOpen({ budget: true }, 'sponsor')).toEqual({ href: '/sponsor' });
    expect(sinceOpen({ schedule: true }, 'sponsor')).toEqual({ href: '/plan/schedule' });
    expect(sinceOpen({ deliveries: true }, 'client_rep')).toEqual({ href: '/today' });
    expect(sinceOpen({ benefit: 'b1' }, 'sponsor')).toEqual({ href: '/plan/scope/benefits/b1' });
    expect(sinceOpen({ pack: 'p1' }, 'sponsor')).toEqual({ href: '/report/stages/closure/p1' });
  });
});

describe('how many lines show', () => {
  const lines = Array.from({ length: 13 }, (_, i) => line(`l${i}`));

  it('shows the newest ten, then the rest once asked', () => {
    expect(shownLines(lines, false)).toEqual({ shown: lines.slice(0, 10), more: true });
    expect(shownLines(lines, true)).toEqual({ shown: lines, more: false });
    expect(shownLines(lines.slice(0, 10), false)).toEqual({ shown: lines.slice(0, 10), more: false });
  });

  it('takes out a line as soon as it is opened', () => {
    expect(withoutOpened(lines.slice(0, 3), new Set(['l1'])).map((l) => l.id)).toEqual(['l0', 'l2']);
  });
});

describe('a line’s words', () => {
  it('says what changed, then who and when beneath it, on the project’s own day', () => {
    const words = lineWords('en', line('a'), RIYADH);
    expect(words.text).toBe('New comment on Write the solution design document.');
    expect(words.detail).toBe('Hana Aziz · 10 Mar, 13:05');
    expect(lineWords('en', line('s', { day: '2027-09-14' }), RIYADH).detail).toBe('Hana Aziz · 14 Sep, 13:05');
    // Wherever the reader is, it is the project's own time, as the conversation tells it.
    expect(lineWords('en', line('a'), 'Europe/London').detail).toBe('Hana Aziz · 10 Mar, 10:05');
  });

  it('gives when alone where no one is named, and the day an item became late', () => {
    expect(lineWords('en', line('b', { who: null }), RIYADH).detail).toBe('10 Mar, 13:05');
    const overdue = line('c', { kind: 'overdue', task: 'Solution design accepted', due: '2027-03-07', overdueOn: '2027-03-08', who: null } as Partial<SinceLineView>);
    expect(lineWords('en', overdue, RIYADH)).toEqual({ text: 'Solution design accepted was due on 7 March 2027 and is not done.', detail: 'Late since 8 March 2027' });
    expect(plain(lineWords('ar', overdue, RIYADH).text)).toBe('كان موعد «Solution design accepted» في 7 مارس 2027، ولم يُنجَز بعد.');
  });

  it('says of the reader’s own held-up work that it waits, never that it is late', () => {
    const own = line('d', { kind: 'overdue', task: 'Solution design accepted', due: '2027-03-07', waits: true, who: null } as Partial<SinceLineView>);
    expect(lineWords('en', own, RIYADH)).toEqual({ text: 'Solution design accepted was due on 7 March 2027 and is not done.', detail: 'It cannot start until earlier work is done' });
    expect(lineWords('ar', own, RIYADH).detail).toBe('لا يمكن أن يبدأ حتى يُنجز عمل قبله');
  });
});

describe('what moved since the last look at a space', () => {
  const view = (lines: SinceLineView[], extra: Partial<SinceView> = {}): SinceView => ({ firstVisit: false, lastLookDay: '2027-03-05', timeZone: RIYADH, lines, earlier: 0, olderCut: false, newest: null, ...extra });

  const said = (space: 'plan' | 'run', seen: SinceView | undefined) => {
    const moved = movedOf(seen);
    return moved && movedText('en', space, moved.count, moved.since);
  };

  it('says how much moved since the last look there, and on what day', () => {
    expect(said('run', view([line('a'), line('b')]))).toBe('Since you last looked, on 5 March 2027: 2 more late commitments.');
    expect(said('plan', view([line('a')], { earlier: 2 }))).toBe('Since you last looked, on 5 March 2027: 3 changes to the milestones.');
  });

  it('is not shown on a first visit, with nothing listed, or while the list loads', () => {
    expect(said('run', view([], { firstVisit: true }))).toBeNull();
    expect(said('run', view([]))).toBeNull();
    expect(said('plan', undefined)).toBeNull();
  });
});
