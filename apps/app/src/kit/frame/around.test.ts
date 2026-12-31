import { messages } from '@almodeer/i18n';
import { describe, expect, it } from 'vitest';
import { headSaid } from './around';

/** Without the marks that keep a name in its own direction, and with the spaces that hold a date together as plain ones. */
const plain = (said: string) => said.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');
const every = (count: number, open: string | null) => ({ kind: 'projects', count, open }) as const;

describe('what is heard of the button at the head of the frame', () => {
  it('says how many projects there are and which is open, since the bar shows it', () => {
    expect(plain(headSaid(every(2, 'Qamar patient portal'), 'en', messages('en'), true))).toBe('All my projects, 2 projects, Qamar patient portal is open');
    expect(plain(headSaid(every(2, 'Qamar patient portal'), 'ar', messages('ar'), true))).toBe('كل مشاريعي، مشروعان، المشروع المفتوح: Qamar patient portal');
  });

  it('says no project is open while none is', () => {
    expect(headSaid(every(3, null), 'en', messages('en'), true)).toBe('All my projects, 3 projects');
  });

  it('gives a project its dates with what each rests on, and leaves them out where the page is read beside someone else', () => {
    const portal = { kind: 'project', name: 'Qamar patient portal', initials: 'QP', goLive: { today: '2027-03-10', start: '2027-01-21', due: { on: '2027-08-31' }, lands: { plan: '2027-09-26', pace: '2027-12-08' } } } as const;
    expect(plain(headSaid(portal, 'en', messages('en'), true))).toBe('Qamar patient portal, 31 Aug in the contract, 8 Dec at the pace so far');
    expect(headSaid(portal, 'en', messages('en'), false)).toBe('Qamar patient portal');
  });

  it('gives go-live’s day without a word of a contract to whoever can’t read the clause that sets it', () => {
    const portal = { kind: 'project', name: 'Qamar patient portal', initials: 'QP', goLive: { today: '2027-03-10', start: '2027-01-21', due: { on: '2027-08-31' }, lands: null, untold: true, unread: true } } as const;
    expect(plain(headSaid(portal, 'en', messages('en'), true))).toBe('Qamar patient portal, Go-live 31 Aug');
    expect(plain(headSaid(portal, 'ar', messages('ar'), true))).toBe('Qamar patient portal، التشغيل 31 أغسطس');
  });
});
