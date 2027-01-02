import { describe, expect, it } from 'vitest';
import { settledPoints } from './settled';

const quote = (passageId: string) => ({ passageId }) as never;
type Questions = Parameters<typeof settledPoints>[0];
type Findings = Parameters<typeof settledPoints>[1];

const question = (id: string, of: object = {}) => ({ id, version: 2, text: `Question ${id}`, status: 'answered', answer: '22 June', answeredBy: 'Layla Haddad', answeredOn: '2027-03-10', citations: [quote('q')], ...of }) as unknown as Questions[number];
const finding = (id: string, of: object = {}) => ({ id, version: 3, title: `Issue ${id}`, status: 'resolved', note: '22 June', settledBy: 'Layla Haddad', settledOn: '2027-03-10', answeredIn: null, citations: [quote('f')], ...of }) as unknown as Findings[number];

describe('the points that were settled', () => {
  it('stand once each: an answer under the name of the issue it closed, with who gave it and when', () => {
    expect(settledPoints([question('a')], [finding('b', { answeredIn: 'a' })])).toEqual([
      { id: 'a', key: 'question:a', name: 'Issue b', answer: '22 June', by: 'Layla Haddad', on: '2027-03-10', opens: { of: 'question', id: 'a', version: 2 }, citations: [quote('f'), quote('q')] },
    ]);
  });

  it('stand by themselves where nobody asked, and where a question had no issue under it', () => {
    expect(settledPoints([question('a')], [finding('b')]).map((p) => [p.key, p.name, p.opens.of])).toEqual([
      ['question:a', 'Question a', 'question'],
      ['finding:b', 'Issue b', 'finding'],
    ]);
  });

  it('leave out what is open', () => {
    expect(settledPoints([question('a', { status: 'open', answer: null })], [finding('b', { status: 'open' })])).toEqual([]);
  });
});
