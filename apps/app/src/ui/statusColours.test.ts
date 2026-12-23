import { describe, expect, it } from 'vitest';
import * as map from './statusColours';

const maps = Object.entries(map as Record<string, unknown>).filter((entry): entry is [string, Record<string, string>] => typeof entry[1] === 'object');
const where = (tone: string) => maps.flatMap(([name, m]) => Object.entries(m).filter(([, v]) => v === tone).map(([key]) => `${name}.${key}`));

describe('the one map of status colours (UX-46)', () => {
  it('keeps amber for at risk, behind and a medium level, and nothing else', () => {
    expect(where('amber').sort()).toEqual(['CONFIDENCE_TONE.at_risk', 'LEVEL_TONE.medium', 'PROGRESS_TONE.behind']);
  });

  it('keeps red for late, will miss and a high level', () => {
    expect(where('red').sort()).toEqual(['CONFIDENCE_TONE.will_miss', 'LEVEL_TONE.high', 'PROGRESS_TONE.late']);
  });

  it('draws Draft, a waiting point, Likely and On track as neutral, and done, approved and kept in green', () => {
    expect(map.PLAN_STATUS_TONE.draft).toBe('grey');
    expect(map.RESPONSE_TONE.open).toBe('grey');
    expect(map.CONFIDENCE_TONE.likely).toBe('ink');
    expect(map.PROGRESS_TONE.on_track).toBe('ink');
    expect([map.PROGRESS_TONE.done, map.PLAN_STATUS_TONE.approved, map.KEPT_TONE, map.CONFIDENCE_TONE.sure]).toEqual(['green', 'green', 'green', 'green']);
    // An approved report or document is green, as an approved plan is; amber would read as at risk.
    expect(map.OUTGOING_STATUS_TONE.approved).toBe('green');
    expect(map.OUTGOING_STATUS_TONE.draft).toBe('grey');
  });
});
