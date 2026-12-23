import { describe, expect, it } from 'vitest';
import { RegistersDraftOutput, RegistersUpdateOutput } from './registers';

/**
 * How a benefit is measured is typed by a manager and never drafted (docs/closure-and-portfolio.md
 * section 5.2; decision E118): Deputy's register drafts have no field for a unit, which way is better,
 * a target number, when measuring starts, how often or where values come from. A benefit drafted with
 * a number its sources do not hold is dropped by the check every draft goes through
 * (apps/server/test/registers-fixtures.test.ts reads the fixture that does so).
 */
describe('a drafted benefit', () => {
  it('has words for its measure and no field of how it is measured, in the first draft and since last time', () => {
    for (const output of [RegistersDraftOutput, RegistersUpdateOutput]) {
      const benefit = output.shape.benefits.element;
      expect(Object.keys(benefit.shape).sort()).toEqual(['deliverables', 'measure', 'owner', 'refs', 'title', 'why']);
    }
  });
});
