import { describe, expect, it } from 'vitest';
import type { PlanContent } from '@almodeer/domain';
import { partName, partsOf, partWith } from './parts';

const content = { language: 'en', sections: {} } as unknown as PlanContent;

describe('the parts of a plan’s sheet', () => {
  it('sets a charter’s deliverables and milestones as one list of days, and finds it by either', () => {
    const parts = partsOf('charter', content);
    expect(parts.map((p) => p.key)).not.toContain('deliverables');
    const dates = partWith(parts, 'milestones');
    expect(dates?.key).toBe('dates');
    expect(partWith(parts, 'deliverables')).toBe(dates);
    expect(partName('en', 'charter', dates!)).toBe('What is handed over, and when');
  });
  it('leaves every other plan’s sections as they are', () => {
    const parts = partsOf('scope', content);
    expect(parts.every((p) => p.defs.length === 1 && p.defs[0]!.key === p.key)).toBe(true);
    expect(partName('ar', 'scope', partWith(parts, 'deliverables')!)).toBe('المُخرَجات ومعايير قبولها');
  });
});
