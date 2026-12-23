import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { momentButton, sprintCardItems } from './todayItems';
import { sprintCardAction, tookPartText } from './words';

const plain = (s: string) => s.replace(new RegExp(`[${FSI}${PDI}]`, 'g'), '');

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

  it('open what the reader may read: items to accept on Today, and never the sprint, which a client’s product owner is not shown', () => {
    const [item] = sprintCardItems('en', [{ kind: 'items_to_accept', count: 4 }], null);
    expect(item!.target).toEqual({ href: '/today?accept=open' });
    expect([momentButton(en, item!.key), momentButton(ar, item!.key)]).toEqual(['Accept or return', 'القبول أو الإعادة']);
    expect(momentButton(en, 'sprint:close_sprint:4')).toBe('Open the sprint');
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

describe('who took part in a review', () => {
  const people = ['Dana Yassin', 'Layla Haddad', 'Lina Farouk', 'Sami Odeh', 'Tariq Habib', 'Yousef Karim', 'Reem Khatib'];
  const whole = (name: string) => name.replace(/ /g, '\u00a0');

  it('joins the names the Arabic way, «… و …», each set apart and never split across two lines', () => {
    expect(plain(tookPartText('ar', people))).toBe(`${people.slice(0, -1).map(whole).join('، ')} و ${whole('Reem Khatib')}`);
    expect(tookPartText('ar', ['Lina Farouk'])).toBe(`${FSI}Lina\u00a0Farouk${PDI}`);
  });

  it('joins them the English way, each name whole', () => {
    expect(tookPartText('en', ['Lina Farouk', 'Reem Khatib'])).toBe(`${whole('Lina Farouk')} and ${whole('Reem Khatib')}`);
  });
});
