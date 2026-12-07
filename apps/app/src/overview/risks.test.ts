import { describe, expect, it } from 'vitest';
import type { PlanContent } from '@almodeer/domain';
import { topRisks } from './risks';

const row = (id: string, cells: Record<string, string>) => ({ id, cells });
const register = (...rows: ReturnType<typeof row>[]) => ({ sections: { register: { block: 'table', rows } } }) as unknown as PlanContent;

describe('the top risks on the Overview', () => {
  it('ranks by likelihood times impact as the register rates them, keeping its order on a tie', () => {
    const content = register(
      row('a', { risk: 'Late hardware', likelihood: 'medium', impact: 'medium', owner: 'Faisal Al-Harbi', trigger: 'No shipping date by May' }),
      row('b', { risk: 'Data loss in migration', likelihood: 'high', impact: 'high', owner: 'Mona Saleh', trigger: 'Trial load fails' }),
      row('c', { risk: 'Staff turnover', likelihood: 'low', impact: 'high' }),
      row('d', { risk: 'Scope creep', likelihood: 'high', impact: 'medium' }),
      row('e', { risk: 'Sponsor leaves', likelihood: 'medium', impact: 'high' }),
    );
    expect(topRisks(content).map((r) => r.id)).toEqual(['b', 'd', 'e']);
    expect(topRisks(content)[0]).toEqual({ id: 'b', risk: 'Data loss in migration', owner: 'Mona Saleh', sign: 'Trial load fails' });
  });

  it('puts an unrated risk after every rated one, and skips rows with no risk written', () => {
    const content = register(row('a', { risk: 'Unrated' }), row('b', { risk: '  ', likelihood: 'high', impact: 'high' }), row('c', { risk: 'Rated', likelihood: 'low', impact: 'low' }));
    expect(topRisks(content).map((r) => [r.id, r.owner, r.sign])).toEqual([
      ['c', '', ''],
      ['a', '', ''],
    ]);
  });

  it('is empty when the register has no table', () => {
    expect(topRisks({ sections: {} } as unknown as PlanContent)).toEqual([]);
  });
});
