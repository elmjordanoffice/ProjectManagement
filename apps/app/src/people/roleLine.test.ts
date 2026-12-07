import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { roleLine, roleParts } from './roleLine';

describe('the role line under a person’s name (UX-71)', () => {
  it('leaves out the role when the job title already says it, in either language', () => {
    expect(roleLine(en, 'Project manager', 'manager')).toBe('Project manager');
    expect(roleLine(ar, 'Project manager', 'manager')).toBe('Project manager');
    expect(roleLine(en, 'مدير المشروع', 'manager')).toBe('مدير المشروع');
    expect(roleLine(ar, ' project Manager ', 'manager')).toBe(' project Manager ');
  });

  it('keeps both when they say different things, and copes with either missing', () => {
    expect(roleLine(en, 'Solution architect', 'team')).toBe('Solution architect · Team member');
    expect(roleLine(ar, 'Solution architect', 'team')).toBe('Solution architect · عضو في الفريق');
    expect(roleParts(en, null, 'sponsor')).toEqual(['Sponsor']);
    expect(roleParts(en, 'Head of IT', null)).toEqual(['Head of IT']);
    expect(roleParts(en, null, null)).toEqual([]);
  });
});
