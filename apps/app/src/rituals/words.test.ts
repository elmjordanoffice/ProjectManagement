import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { sprintCardItems } from './todayItems';
import { sprintCardAction, sprintLabel } from './words';

const plain = (s: string) => s.replace(new RegExp(`[${FSI}${PDI}]`, 'g'), '');

describe('a sprint as a reader reads it', () => {
  it('is "Sprint {n}" in the reader’s language unless it has its own name, which Arabic isolates', () => {
    expect(sprintLabel('en', { number: 4, name: null })).toBe('Sprint 4');
    expect(plain(sprintLabel('ar', { number: 4, name: null }))).toBe('الدورة 4');
    expect(sprintLabel('en', { number: 4, name: 'Pick-up' })).toBe('Pick-up');
    expect(sprintLabel('ar', { number: 4, name: 'Pick-up' })).toBe(`${FSI}Pick-up${PDI}`);
  });
});

describe('Today’s sprint cards (docs/delivery-and-agile.md section 11.2)', () => {
  it('lead to the stand-up, the sprint and the sprint’s two records', () => {
    expect(sprintCardAction(en, { kind: 'standup_summary', asked: 4, answered: 3, stuck: 1 })).toEqual([{ label: 'Open the stand-up', href: '/run/sprint?view=standup' }]);
    expect(sprintCardAction(en, { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' })).toEqual([
      { label: 'Record the review', href: '/run/sprint/4/review' },
      { label: 'Record the retrospective', href: '/run/sprint/4/retrospective' },
    ]);
    expect(sprintCardAction(ar, { kind: 'close_sprint', number: 4 }).map((a) => a.href)).toEqual(['/run/sprint']);
    // The person's own stand-up is answered on the card itself, and items to accept open a sheet there.
    expect(sprintCardAction(en, { kind: 'standup' })).toEqual([]);
    expect(sprintCardAction(en, { kind: 'items_to_accept', count: 3 })).toEqual([]);
  });

  it('count in the Today ring, one item each, in words that name nobody who has not answered', () => {
    const items = sprintCardItems('en', [{ kind: 'standup' }, { kind: 'standup_summary', asked: 4, answered: 3, stuck: 1 }, { kind: 'items_to_accept', count: 3 }], 4);
    expect(items.map((i) => i.key)).toEqual(['sprint:standup:4', 'sprint:standup_summary:4', 'sprint:items_to_accept:4']);
    expect(items.map((i) => i.label)).toEqual(['Your stand-up for today.', '3 of 4 answers are in. 1 answer is still to come. 1 item is stuck.', '3 items wait for your acceptance.']);
    expect(items[1]!.target).toEqual({ href: '/run/sprint?view=standup' });
    const arabic = sprintCardItems('ar', [{ kind: 'review_and_retrospective', number: 4, on: '2027-03-11' }], 4);
    expect(arabic[0]!.key).toBe('sprint:review_and_retrospective:4');
    expect(plain(arabic[0]!.label)).toContain('الدورة');
  });
});
