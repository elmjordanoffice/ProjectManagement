import { dayScale } from '@almodeer/charts';
import { describe, expect, it } from 'vitest';
import type { PlanTask } from '../plan/data';
import { dayNumber } from '../plan/scale';
import { plan, task, today } from '../tasks/fixture';
import { barMarks } from './barMarks';
import { rowsOf } from './work';

const n = dayNumber;
const scale = dayScale(n('2027-03-01'), n('2027-06-30'), 0, 1000);
const drawn = (more: Partial<PlanTask>, proposed = false) => barMarks(rowsOf(plan([task('a', more)])).get('a')!.work, proposed, scale, 18, { reading: 'plan', today: n(today) });

describe('a row whose bar is moved', () => {
  it('keeps the contract’s date apart from the bar, so that it stays on its day', () => {
    const deadlines = [{ date: '2027-04-02', source: null }] as unknown as PlanTask['deadlines'];
    const { marks, stays } = drawn({ deadlines });
    expect(stays).toHaveLength(1);
    expect(marks.over).toEqual(drawn({}).marks.over);
    expect(drawn({ milestone: true, deadlines }).stays).toHaveLength(1);
    expect(drawn({}).stays).toEqual([]);
  });

  it('leaves what is done and the days past its date where they are', () => {
    const late = { start: '2027-03-01', finish: '2027-03-04', status: 'in_progress', percentComplete: 50, late: true } as Partial<PlanTask>;
    const { marks, stays } = drawn(late);
    expect(marks.over.map((x) => [x.line, x.fill])).toEqual([['planned', undefined]]);
    expect(stays.map((x) => x.fill)).toEqual(['ink', 'late']);
    // While it is moved the bar alone is a proposal: what has been stays as it was.
    expect(drawn(late, true).stays).toEqual(stays);
  });

  it('leaves the place that a milestone has left where it is', () => {
    const { work } = rowsOf(plan([task('a', { milestone: true })])).get('a')!;
    const from = (now: number) => barMarks({ ...work, now: [now, now] }, false, scale, 18, { reading: 'today', today: n(today) });
    const [one, two] = [from(n('2027-04-20')), from(n('2027-05-20'))];
    expect(one.stays.map((x) => [x.line, x.round])).toEqual([['planned', true]]);
    expect(two.stays).toEqual(one.stays);
    expect(one.marks.over.map((x) => x.line)).toEqual([undefined, 'ink']);
  });

  it('is quieter while only this app has worked its days out, and stands on the same ones', () => {
    const [server, app] = [drawn({}).marks.over, drawn({}, true).marks.over];
    expect(server.map((x) => x.line)).toEqual(['ink']);
    expect(app.map((x) => x.line)).toEqual(['planned']);
    expect(app.map((x) => x.d)).toEqual(server.map((x) => x.d));
  });
});
