import { describe, expect, it } from 'vitest';
import { callHtml, callText, type CallPaper } from './paper';

const paper: CallPaper = {
  title: 'Brief for the call',
  day: 'Wednesday 10 March',
  who: 'Salma Rahman, Qamar Health Cluster',
  questions: [
    { title: 'Has the Client approved <Bayan> in writing?', from: ['Annex B, B.4', 'Clause 11.2'], answer: 'Yes, we have it' },
    { title: 'Where is Annex A?', from: ['Clause 1.1'], answer: null },
  ],
  lists: [{ title: 'What we owe Qamar', rows: [{ day: '7 March', name: 'Written approval of the host.', note: 'In the contract (Annex B, M2)' }] }],
};
const family = (script: string, weight: string) => `${script}-${weight}`;

describe('the brief for a call, printed and copied', () => {
  it('copies the questions with their clauses and any answer, then what is owed', () => {
    expect(callText('en', paper)).toBe(
      [
        'Brief for the call',
        'Wednesday 10 March',
        'Salma Rahman, Qamar Health Cluster',
        '',
        '1. Has the Client approved <Bayan> in writing? (Annex B, B.4; Clause 11.2) Answer: Yes, we have it.',
        '2. Where is Annex A? (Clause 1.1)',
        '',
        'What we owe Qamar',
        '7 March  Written approval of the host. In the contract (Annex B, M2)',
      ].join('\n'),
    );
  });

  it('keeps a name’s direction marks out of the text', () => {
    expect(callText('en', { ...paper, title: '\u2068Qamar\u2069 brief' }).split('\n')[0]).toBe('Qamar brief');
  });

  it('prints in the reader’s language and direction, in the app’s own letters, with what people wrote escaped', () => {
    const html = callHtml('ar', { ...paper, title: 'إحاطة المكالمة' }, family);
    expect(html).toMatch(/<html lang="ar" dir="rtl">/);
    expect(html).toContain('font-family: ar-600');
    expect(html).toContain('الإجابة: ');
    expect(html).toContain('&lt;Bayan&gt;');
    expect(html).not.toContain('<Bayan>');
    expect(callHtml('en', paper, family)).toMatch(/<html lang="en" dir="ltr">/);
  });

  it('leaves out a part with nothing in it', () => {
    const bare = { ...paper, questions: [], lists: [], who: '' };
    expect(callText('en', bare)).toBe('Brief for the call\nWednesday 10 March');
    expect(callHtml('en', bare, family)).not.toContain('<h2>');
  });
});
