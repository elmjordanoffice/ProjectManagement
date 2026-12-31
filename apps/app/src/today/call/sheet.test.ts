import { describe, expect, it } from 'vitest';
import { ar, callDayWords, en } from '@almodeer/i18n';
import type { Brief, BriefItem } from '../../commitments/data';
import { callHtml, callText } from './paper';
import { sheetPaper } from './sheet';

type Owed = Brief['sheet']['weOwe'][number];
const owed = (name: string, on: string, over: Partial<Owed> = {}): Owed => ({ kind: 'task', id: name, name, label: null, on, other: null, from: { kind: 'schedule' }, owners: [], ...over });

/** The manager's own row of the same piece: whose it is, how far it is and what was said of it. */
const piece: BriefItem = {
  ref: 'W1', source: 'commitment', taskId: 't1', name: 'Integration test sign-off', owners: ['Dana Yassin'], due: '2027-02-12', dueSource: 'deadline', otherDue: null, finish: '2027-03-19', key: false,
  kept: false, doneOn: null, overdue: true, reasons: ['overdue'], heldUp: false, heldUpBy: [], confidence: 'at_risk', confidenceOn: '2027-03-08', expectedOn: null, stale: false, percentComplete: 40,
};
const client: Brief = {
  id: 'b1', with: 'client', partyId: 'qamar', who: ['Qamar Health Cluster'], meetsOn: '2027-03-15', title: null, version: 3, today: '2027-03-10',
  sections: { waiting: [piece], owe: [], theyOwe: [], decisions: [{ ref: 'D1', source: 'finding', findingId: 'f1', kind: 'gap', severity: 'high', title: 'Annex A is mentioned but is not here' }] },
  more: { waiting: 2, owe: 0, theyOwe: 0, decisions: 0 },
  topic: { by: 'deputy', state: 'chosen', ref: 'W1', why: 'They expect sign-off and it is late.', opening: 'Start with the new date.', outOfDate: false, handWritten: false },
  deputyAvailable: true, canChoose: true, bringBack: { questions: [], decisions: [{ id: 'd1', question: 'Who pays for the second centre?', decideBy: null }] }, earliest: '2027-03-19',
  sheet: {
    weOwe: [owed('Integration test sign-off', '2027-02-12', { from: { kind: 'contract', source: 'Annex B, M3' } }), owed('Release', '2027-06-15', { other: { on: '2027-06-22', source: 'Annex B, M4' }, from: { kind: 'contract', source: 'Clause 4.3' } }), owed('Extra report', '', { on: null, from: { kind: 'undated' } })],
    theyOwe: [owed('Written approval of the host.', '2027-03-15', { kind: 'entry', label: 'D1', from: { kind: 'register' } }), owed('Test data', '2027-05-23', { from: { kind: 'agreed' } })],
    asks: { ours: [], theirs: [{ id: 'o1', description: 'Provide test data <anonymised> & signed off', dueRule: 'Within ten working days', clause: '7.2' }] },
    until: null,
  },
};
const text = (locale: 'en' | 'ar', brief: Brief) => callText(locale, sheetPaper(locale, locale === 'ar' ? ar : en, brief));

describe('the sheet of a meeting brief, printed or copied', () => {
  it('says what each side owes, by which day, and where the day comes from', () => {
    expect(text('en', client)).toBe(
      [
        'Meeting with Qamar Health Cluster',
        'Monday 15 March',
        'As it stands on 10 March',
        '',
        'What we owe Qamar Health Cluster',
        '12 February  Integration test sign-off. In the contract (Annex B, M3)',
        '15 or 22 June  Release. The contract holds both dates',
        'No date  Extra report.',
        '',
        'What Qamar Health Cluster owes us',
        '15 March  Written approval of the host. Dependency D1',
        '23 May  Test data. As first agreed',
        '',
        'The contract also asks of Qamar Health Cluster',
        'Clause 7.2  Provide test data <anonymised> & signed off. Within ten working days',
      ].join('\n'),
    );
  });

  it('takes nothing that is private to the manager: no colleague, no lateness, no share done, no issue, and none of Deputy’s coaching', () => {
    const paper = sheetPaper('en', en, client);
    for (const said of [callText('en', paper), callHtml('en', paper, (script, weight) => `${script}-${weight}`)])
      for (const words of ['Dana', '40%', 'At risk', 'late', 'Annex A', 'They expect', 'Start with', 'second centre', '19 March', callDayWords('en', client.today).hard.say, 'Not for them', en.brief.topicByDeputy]) expect(said).not.toContain(words);
  });

  it('is in Arabic throughout but for the names, and says «العميل» for a client whose name is in Latin letters', () => {
    const said = text('ar', client);
    expect(said).toContain('ما علينا تجاه العميل');
    expect(said).toContain('ما على العميل تجاهنا');
    expect(said).toContain('ما يطلبه العقد من العميل أيضًا');
    expect(said).toContain('الوضع كما هو في 10 مارس');
  });

  it('names the vendor by its own name in both languages', () => {
    const vendor: Brief = { ...client, with: 'vendor', who: ['Bayan Hosting'], sheet: { ...client.sheet, asks: { ours: [], theirs: [] } } };
    expect(text('en', vendor)).toContain('What we owe Bayan Hosting');
    expect(text('ar', vendor)).toContain('ما على Bayan Hosting تجاهنا');
  });

  it('with the team, puts its own work first, each piece with its owner', () => {
    const team: Brief = { ...client, with: 'team', partyId: null, who: [], sheet: { weOwe: [owed('Test data', '2027-05-23', { owners: ['Salma Rahman'] })], theyOwe: [owed('Prototype', '2027-03-16', { owners: ['Dana Yassin', 'Yousef Karim'] })], asks: { ours: [], theirs: [] }, until: '2027-03-24' } };
    expect(text('en', team).split('\n').slice(3)).toEqual(['', 'The team’s work to 24 March', '16 March  Prototype. Dana Yassin and Yousef Karim. In the Schedule', '', 'What the team is waiting for', '23 May  Test data. Salma Rahman. In the Schedule']);
  });

  it('with the sponsor, says what is still to deliver, and leaves out a side with nothing on it', () => {
    const sponsor: Brief = { ...client, with: 'sponsor', partyId: null, who: ['Omar Saleh'], sheet: { ...client.sheet, theyOwe: [], asks: { ours: [], theirs: [] } } };
    const said = text('en', sponsor);
    expect(said).toContain('Still to deliver\n12 February');
    expect(said).not.toContain('owes us');
  });
});
