import type { MeetingLine, MeetingPerson, MeetingsHome, ProposalLine } from '@/meetings/types';

/** The meetings of the demo project, for the stories. Everybody and everything in them is made up. */

export const TODAY = '2027-03-10';
export const ZONE = 'Asia/Riyadh';
export const WEEK = { days: [0, 1, 2, 3, 4], from: '08:00', to: '16:00' };

/** A time in Riyadh as the server sends it. */
export const at = (day: string, time: string) => new Date(`${day}T${time}:00+03:00`).toISOString();
export const NOW = at(TODAY, '09:10');

const QAMAR = 'Qamar Health Cluster';
const SARAB = 'Sarab Systems';
const person = (id: string, name: string, side: MeetingPerson['side'], party: string): MeetingPerson => ({ id, name, side, party, me: false });
export const LAYLA = person('layla', 'Layla Haddad', 'internal', SARAB);
export const YOUSEF = person('yousef', 'Yousef Karim', 'internal', SARAB);
export const SAMI = person('sami', 'Sami Odeh', 'internal', SARAB);
export const HANA = person('hana', 'Hana Aziz', 'internal', SARAB);
export const OMAR = person('omar', 'Omar Saleh', 'sponsor', SARAB);
export const SALMA = person('salma', 'Salma Rahman', 'client', QAMAR);
export const KHALID = person('khalid', 'Khalid Mansour', 'client', QAMAR);
export const RAMI = person('rami', 'Rami Aoun', 'vendor', 'Tariq Design Studio');
export const LONG_NAME = person('long', 'Abdulrahman bin Abdulaziz Al-Mutairi Al-Shammari', 'client', 'Ministry of Health, Directorate of Digital Services for the Eastern Region');
export const SARA = person('sara', 'سارة النعيمي', 'client', 'تجمع قمر الصحي');

/** The same people with one of them reading. */
export const readBy = (me: string, people: readonly MeetingPerson[]): MeetingPerson[] => people.map((p) => ({ ...p, me: p.id === me }));

export const SUPPLY = 'Agree how Qamar supplies the interface specification of the hospital information system';
export const FOLLOW_UP = 'Follow-up on the solution design';
export const LONG_PURPOSE = 'Go through the data dictionary of the hospital information system with the integration team, settle the eleven fields that the national appointments exchange names otherwise, and agree who changes what before the solution design is signed';

const TEAMS = 'https://teams.example/join/1';

export const line = (id: string, purpose: string, startsAt: string, endsAt: string, people: MeetingPerson[], more: Partial<MeetingLine> = {}): MeetingLine => ({
  id, purpose, startsAt, endsAt, where: 'online', place: null, joinUrl: TEAMS, provider: 'microsoft', status: 'scheduled', mine: people.some((p) => p.me), people, ...more,
});

export const proposal = (id: string, purpose: string, by: MeetingPerson, more: Partial<ProposalLine> = {}): ProposalLine => ({ id, purpose, minutes: 45, state: 'collecting', asks: null, proposedBy: by, offers: [], agreed: null, waitsFor: [], ...more });

const offer = (id: string, startsAt: string, minutes = 45) => ({ id, startsAt, endsAt: new Date(Date.parse(startsAt) + minutes * 60_000).toISOString() });
export const ROUND_ONE = [offer('o1', at('2027-03-14', '14:00')), offer('o2', at('2027-03-15', '11:00')), offer('o3', at('2027-03-16', '12:30'))];
export const ROUND_TWO = [offer('o4', at('2027-03-16', '13:15')), offer('o5', at('2027-03-18', '08:00')), offer('o6', at('2027-03-14', '08:00'))];

export const PAST: MeetingLine[] = [
  line('p1', 'Kickoff with Qamar', at('2027-02-24', '10:00'), at('2027-02-24', '11:30'), readBy('layla', [LAYLA, YOUSEF, SALMA, HANA, KHALID]), { status: 'held' }),
  line('p2', 'Walk through the booking flow', at('2027-02-18', '13:00'), at('2027-02-18', '14:00'), readBy('layla', [LAYLA, SALMA, RAMI]), { status: 'held' }),
  line('p3', 'Weekly look at the plan', at('2027-02-11', '09:00'), at('2027-02-11', '09:30'), readBy('layla', [LAYLA, YOUSEF]), { status: 'cancelled' }),
];

export const home = (more: Partial<MeetingsHome> = {}): MeetingsHome => ({ today: TODAY, now: NOW, zone: ZONE, week: WEEK, proposes: true, coming: [], arranging: [], past: PAST, ...more });

const followUp = (me: string) => line('m1', FOLLOW_UP, at(TODAY, '10:00'), at(TODAY, '10:30'), readBy(me, [LAYLA, YOUSEF, SALMA, HANA]));
const weekly = (me: string) => line('m2', 'Weekly look at the plan', at('2027-03-11', '09:00'), at('2027-03-11', '09:30'), readBy(me, [LAYLA, YOUSEF, SAMI]));
const security = (me: string) => line('m3', 'Security review of the patient sign-in', at('2027-03-17', '14:30'), at('2027-03-17', '16:00'), readBy(me, [LAYLA, YOUSEF, RAMI]), { where: 'in_person', place: 'Qamar headquarters, room 4', joinUrl: null, provider: null });
const supply = (more: Partial<ProposalLine>) => proposal('a1', SUPPLY, YOUSEF, { offers: ROUND_TWO, ...more });

export const HOMES = {
  today: home({ coming: [followUp('layla'), weekly('layla'), security('layla')], arranging: [supply({ waitsFor: [SALMA, KHALID] }), proposal('a2', 'Show the sponsor the first working screens', { ...LAYLA, me: true }, { asks: 'again', state: 'refused', offers: [] })] }),
  now: home({ now: at(TODAY, '10:12'), coming: [followUp('layla'), weekly('layla')], arranging: [supply({ waitsFor: [KHALID] })] }),
  book: home({ coming: [weekly('yousef'), security('yousef')], past: PAST, arranging: [supply({ asks: 'book', state: 'agreed', agreed: ROUND_TWO[1]!.startsAt, proposedBy: { ...YOUSEF, me: true } })] }),
  answer: home({ proposes: true, coming: [security('salma')], arranging: [supply({ asks: 'answer', waitsFor: 2 }), proposal('a3', 'Agree the training dates for the call centre', HANA, { asks: 'answer', offers: [offer('t1', at('2027-03-21', '10:00'), 60), offer('t2', at('2027-03-22', '12:00'), 60)], minutes: 60, waitsFor: 1 })], past: [] }),
  next: home({ coming: [weekly('layla'), security('layla')] }),
  arranging: home({ arranging: [supply({ waitsFor: [SALMA, KHALID] })], past: [] }),
  finding: home({ arranging: [supply({ state: 'finding', proposedBy: { ...LAYLA, me: true }, offers: [] })], past: [] }),
  stuck: home({ arranging: [supply({ state: 'no_slot', asks: 'again', offers: [], proposedBy: { ...LAYLA, me: true } })], past: [] }),
  first: home({ past: [] }),
  between: home(),
  invited: home({ past: [], proposes: false }),
  finished: home({ proposes: false }),
  busy: home({
    coming: [
      followUp('layla'),
      line('b1', 'Go through the open questions of the contract', at(TODAY, '10:15'), at(TODAY, '11:15'), readBy('layla', [LAYLA, SALMA])),
      line('b2', LONG_PURPOSE, at(TODAY, '12:30'), at(TODAY, '14:00'), readBy('layla', [LAYLA, YOUSEF, SALMA, HANA, KHALID, SAMI, RAMI, OMAR, LONG_NAME])),
      weekly('layla'),
      line('b3', 'Team check before the client’s review', at('2027-03-11', '15:15'), at('2027-03-11', '15:30'), readBy('layla', [LAYLA, YOUSEF])),
      line('b4', 'مراجعة شاشات الحجز مع فريق تجمع قمر الصحي', at('2027-03-14', '11:00'), at('2027-03-14', '12:00'), readBy('layla', [LAYLA, SARA])),
      security('hana'),
      line('b5', 'Late call with the hosting company', at('2027-03-16', '17:30'), at('2027-03-16', '18:15'), readBy('layla', [LAYLA, RAMI])),
    ],
    arranging: [supply({ waitsFor: [SALMA, KHALID, LONG_NAME, RAMI, OMAR] }), proposal('a4', LONG_PURPOSE, { ...LAYLA, me: true }, { asks: 'book', state: 'agreed', offers: [offer('l1', at('2027-03-17', '09:00'), 90)], agreed: at('2027-03-17', '09:00'), minutes: 90 })],
    past: [...PAST, ...PAST.map((m) => ({ ...m, id: `${m.id}-b` }))],
  }),
} satisfies Record<string, MeetingsHome>;
