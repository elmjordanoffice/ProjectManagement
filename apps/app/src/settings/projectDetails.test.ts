import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { offersProjectSettings, weekdaysLine } from './projectDetails';

describe('Project settings', () => {
  it('is offered to the project manager and the co-manager only', () => {
    expect(offersProjectSettings('manager')).toBe(true);
    expect(offersProjectSettings('co_manager')).toBe(true);
    for (const role of ['team', 'sponsor', 'client_rep', 'vendor_rep', 'observer', null] as const) expect(offersProjectSettings(role)).toBe(false);
  });

  it('says working days in a row as a range, round the week too, and others as a list', () => {
    expect(weekdaysLine('en', en, [0, 1, 2, 3, 4])).toBe('Sunday to Thursday');
    expect(weekdaysLine('en', en, [1, 2, 3, 4, 5])).toBe('Monday to Friday');
    expect(weekdaysLine('en', en, [6, 0, 1, 2, 3])).toBe('Saturday to Wednesday');
    expect(weekdaysLine('en', en, [0, 1, 2, 3, 4, 5, 6])).toBe('Sunday to Saturday');
    expect(weekdaysLine('en', en, [0, 2, 4])).toBe('Sunday, Tuesday and Thursday');
    expect(weekdaysLine('en', en, [5, 6])).toBe('Friday and Saturday');
    expect(weekdaysLine('en', en, [3])).toBe('Wednesday');
    expect(weekdaysLine('ar', ar, [0, 1, 2, 3, 4])).toBe('من الأحد إلى الخميس');
  });
});
