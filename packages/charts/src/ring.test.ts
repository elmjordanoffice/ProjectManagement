import { describe, expect, it } from 'vitest';
import { workloadRing } from './ring';

describe('the workload ring', () => {
  it('fills by assigned days against capacity', () => {
    expect(workloadRing(3, 5)).toEqual({ share: 0.6, over: 0, state: 'room' });
  });

  it('is full, and neutral, at exactly the working days', () => {
    expect(workloadRing(5, 5)).toEqual({ share: 1, over: 0, state: 'full' });
  });

  it('draws the part over capacity, and no more than one more turn', () => {
    expect(workloadRing(6, 5)).toEqual({ share: 1, over: 0.2, state: 'over' });
    expect(workloadRing(20, 5).over).toBe(1);
  });

  it('draws nothing for nobody assigned, and work with no capacity as over', () => {
    expect(workloadRing(0, 5).state).toBe('none');
    expect(workloadRing(0, 0).state).toBe('none');
    expect(workloadRing(2, 0)).toEqual({ share: 1, over: 1, state: 'over' });
  });
});
