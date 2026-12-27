import { describe, expect, it } from 'vitest';
import { ar, en, partsWords } from '@almodeer/i18n';
import { briefDocument, briefHtml, briefText, type ItemDetails } from './briefText';
import type { Brief, BriefItem } from './data';

const commitment: BriefItem = {
  ref: 'waiting:0',
  source: 'commitment',
  taskId: '0190a3a0-0000-7000-8000-000000000001',
  name: 'Integration test sign-off',
  owners: ['Dana Yassin'],
  due: '2027-03-12',
  dueSource: 'deadline',
  otherDue: null,
  finish: '2027-03-19',
  key: false,
  kept: false,
  doneOn: null,
  overdue: false,
  reasons: ['lands_late'],
  heldUp: false,
  heldUpBy: [],
  confidence: 'at_risk',
  confidenceOn: '2027-03-08',
  expectedOn: null,
  stale: false,
  percentComplete: 40,
};

const obligation: BriefItem = {
  ref: 'theyOwe:0',
  source: 'obligation',
  itemId: '0190a3a0-0000-7000-8000-000000000002',
  owedBy: 'client',
  description: 'Provide test data <anonymised> & signed off',
  dueRule: null,
  clause: '7.2',
};

function brief(topic: Brief['topic']): Brief {
  return {
    id: '0190a3a0-0000-7000-8000-000000000010',
    with: 'client',
    partyId: '0190a3a0-0000-7000-8000-000000000011',
    who: ['Qamar Health Cluster'],
    sides: { supplier: 'Sarab Systems', client: 'Qamar Health Cluster' },
    meetsOn: '2027-03-15',
    title: null,
    version: 3,
    today: '2027-03-10',
    sections: { waiting: [commitment], owe: [], theyOwe: [obligation], decisions: [] },
    more: { waiting: 2, owe: 0, theyOwe: 0, decisions: 0 },
    topic,
    deputyAvailable: true,
    canChoose: true,
  };
}

const deputyTopic: Brief['topic'] = {
  by: 'deputy',
  state: 'chosen',
  ref: 'waiting:0',
  why: 'They expect sign-off on the 12th and the plan now lands on the 19th.',
  opening: 'Start with the new date and what moves it.',
  outOfDate: false,
  handWritten: false,
};

const details = (item: BriefItem): ItemDetails =>
  item.source === 'commitment' ? { lines: [[item.owners.join(', '), 'Due 12 Mar']], status: 'Owner says: At risk · 8 Mar' } : { lines: [], status: 'Clause 7.2' };

describe('a meeting brief printed or copied as text', () => {
  it('copies what the page shows, with the coaching line kept beside Deputy’s suggestion', () => {
    const text = briefText(briefDocument('en', en, brief(deputyTopic), details));
    expect(text.split('\n').slice(0, 3)).toEqual(['Meeting with Qamar Health Cluster', 'Meeting brief · 15 Mar 2027', 'Put together from the project as it is today, 10 Mar 2027.']);
    expect(text).toContain('The one difficult topic\nIntegration test sign-off\nWhy it is hard: They expect sign-off');
    expect(text).toContain('A way to open it: Start with the new date and what moves it.');
    expect(text).toContain(en.brief.topicByDeputy);
    expect(text).toContain('What Qamar Health Cluster is waiting for\n• Integration test sign-off\n  Dana Yassin · Due 12 Mar\n  Owner says: At risk · 8 Mar\nAnd 2 more');
    expect(text).toContain('What you owe Qamar Health Cluster\nNothing at the moment.');
    expect(text).toContain('• Provide test data <anonymised> & signed off\n  Clause 7.2');
  });

  it('says when a simple rule chose the topic, and offers no coaching then', () => {
    const text = briefText(briefDocument('en', en, brief({ by: 'rule', ref: 'waiting:0', rule: 'owed_at_risk', deputyFailed: false }), details));
    expect(text).toContain(`${en.brief.rules.owed_at_risk}\n${en.brief.byRule}`);
    expect(text).not.toContain(en.brief.topicByDeputy);
  });

  it('marks text written by hand for the demo, and a choice made before the brief changed', () => {
    const text = briefText(briefDocument('en', en, brief({ ...deputyTopic, handWritten: true, outOfDate: true } as Brief['topic']), details));
    expect(text).toContain(partsWords('en').demo.said);
    expect(text).toContain(en.brief.outOfDate);
  });

  it('is built from the brief alone, so nothing else the manager sees privately can reach it', () => {
    const withExtra = { ...brief(deputyTopic), peoplePrompts: [{ text: 'Check in with Dana about their workload' }] } as Brief;
    const doc = briefDocument('en', en, withExtra, details);
    expect(briefText(doc)).not.toContain('workload');
    expect(briefHtml(doc)).not.toContain('workload');
  });

  it('prints an Arabic brief right to left, in Arabic throughout, with the coaching line and names kept apart', () => {
    const html = briefHtml(briefDocument('ar', ar, brief(deputyTopic), details));
    expect(html).toMatch(/<html lang="ar" dir="rtl">/);
    expect(html).toContain('IBMPlexSansArabic_400Regular');
    expect(html).toContain(ar.brief.topicTitle);
    expect(html).toContain(ar.brief.topicByDeputy);
    expect(html).toContain('<bdi>Dana Yassin</bdi>');
    // A name in English stands on the right with the lines that are about it.
    expect(html).toContain('h1, .name { text-align: right; }');
    // What the brief holds is escaped, so a name or note is printed as written and never read as markup.
    expect(html).toContain('Provide test data &lt;anonymised&gt; &amp; signed off');
    expect(html).not.toContain('<anonymised>');
  });

  it('prints an English brief left to right in the platform’s face', () => {
    const html = briefHtml(briefDocument('en', en, brief(null), details));
    expect(html).toMatch(/<html lang="en" dir="ltr">/);
    expect(html).not.toContain('IBMPlexSansArabic');
    expect(html).toContain(en.brief.noTopic);
    expect(html).toContain('<title>Meeting with Qamar Health Cluster</title>');
  });
});
