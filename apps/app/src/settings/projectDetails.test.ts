import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { detailsChanged, detailsProblem, nextHoliday, offersProjectSettings, weekdaysLine, type DetailsForm } from './projectDetails';

const saved: DetailsForm = { name: 'Qamar patient portal', client: 'Qamar Health Cluster', startsOn: '2027-01-10', finishesOn: '2027-08-31', approach: 'hybrid' };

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

  it('finds the next holiday from today', () => {
    expect(nextHoliday(['2027-09-23', '2027-02-22', '2027-03-30'], '2027-03-10')).toBe('2027-03-30');
    expect(nextHoliday(['2027-02-22'], '2027-03-10')).toBeNull();
    expect(nextHoliday([], '2027-03-10')).toBeNull();
  });

  it('refuses the details the database would refuse', () => {
    expect(detailsProblem(saved, true)).toBeNull();
    expect(detailsProblem({ ...saved, name: '   ' }, true)).toBe('nameNeeded');
    expect(detailsProblem({ ...saved, client: '' }, true)).toBe('clientNeeded');
    // A project with no client may leave it empty.
    expect(detailsProblem({ ...saved, client: '' }, false)).toBeNull();
    expect(detailsProblem({ ...saved, finishesOn: '2027-01-09' }, true)).toBe('finishBeforeStart');
    expect(detailsProblem({ ...saved, startsOn: null, finishesOn: '2027-01-09' }, true)).toBeNull();
  });

  it('counts only a real change as one', () => {
    expect(detailsChanged({ ...saved, name: ' Qamar patient portal ' }, saved)).toBe(false);
    expect(detailsChanged({ ...saved, approach: 'agile' }, saved)).toBe(true);
    expect(detailsChanged({ ...saved, startsOn: '2027-01-17' }, saved)).toBe(true);
    expect(detailsChanged({ ...saved, client: 'Qamar Health' }, saved)).toBe(true);
  });
});
