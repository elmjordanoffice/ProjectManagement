import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { commitmentEstimates, ownEstimates, type EstimateSource } from './estimates';

const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

const base: EstimateSource = { taskId: 't', kept: false, doneOn: null, confidence: null, confidenceOn: null, expectedOn: null, stale: false, owners: [] };
const owner = (personId: string, word: Partial<EstimateSource['owners'][number]> = {}) => ({ personId, confidence: null, expectedOn: null, stale: false, ...word });

describe('the confidence on a task card', () => {
  it('shows the viewer’s own word on My tasks, not another owner’s', () => {
    const list: EstimateSource[] = [
      { ...base, taskId: 'a', confidence: 'at_risk', owners: [owner('me', { confidence: 'sure' }), owner('them', { confidence: 'at_risk' })] },
      { ...base, taskId: 'b', owners: [owner('them', { confidence: 'will_miss' })] },
    ];
    const shown = ownEstimates('en', en, list, 'me');
    expect([...shown.entries()]).toEqual([['a', { tone: 'green', label: 'Sure' }]]);
  });

  it('says the date the viewer expects late work to land, in red, and greys an answer gone out of date', () => {
    const list: EstimateSource[] = [
      { ...base, taskId: 'late', owners: [owner('me', { confidence: 'will_miss', expectedOn: '2027-03-21' })] },
      { ...base, taskId: 'old', owners: [owner('me', { confidence: 'likely', stale: true })] },
    ];
    const shown = ownEstimates('en', en, list, 'me');
    expect(shown.get('late')!.tone).toBe('red');
    expect(plain(shown.get('late')!.label)).toBe('Expected 21 Mar');
    expect(shown.get('old')).toEqual({ tone: 'grey', label: 'Likely · Out of date' });
  });

  it('shows nothing for kept work, work nobody has answered, or a viewer who is not on the team', () => {
    const list: EstimateSource[] = [
      { ...base, taskId: 'kept', kept: true, owners: [owner('me', { confidence: 'sure' })] },
      { ...base, taskId: 'silent', owners: [owner('me')] },
    ];
    expect(ownEstimates('en', en, list, 'me').size).toBe(0);
    expect(ownEstimates('en', en, [{ ...base, owners: [owner('me', { confidence: 'sure' })] }], null).size).toBe(0);
  });

  it('shows a commitment’s own confidence on the Board, said as the owner’s and dated, in both languages', () => {
    const list: EstimateSource[] = [
      { ...base, taskId: 'risk', confidence: 'at_risk', confidenceOn: '2027-03-08' },
      { ...base, taskId: 'none' },
      { ...base, taskId: 'kept', kept: true, confidence: 'sure', confidenceOn: '2027-03-01' },
    ];
    const shown = commitmentEstimates('en', en, list);
    expect([...shown.keys()]).toEqual(['risk']);
    expect(shown.get('risk')!.tone).toBe('amber');
    expect(plain(shown.get('risk')!.label)).toMatch(/At risk/);
    expect(plain(commitmentEstimates('ar', ar, list).get('risk')!.label)).toContain(ar.confidence.at_risk);
  });
});
