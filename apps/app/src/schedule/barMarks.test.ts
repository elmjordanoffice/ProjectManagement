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

  it('is quieter while only this app has worked its days out, and stands on the same ones', () => {
    const [server, app] = [drawn({}).marks.over, drawn({}, true).marks.over];
    expect(server.map((x) => x.line)).toEqual(['ink']);
    expect(app.map((x) => x.line)).toEqual(['planned']);
    expect(app.map((x) => x.d)).toEqual(server.map((x) => x.d));
  });
});
