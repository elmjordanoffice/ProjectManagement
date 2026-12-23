import { describe, expect, it } from 'vitest';
import { sourceHref, sourcesOf, type Source } from './answerSources';

const source = (id: string, more: Partial<Source> = {}): Source => ({ kind: 'passage', id, refId: 'doc-1', projectId: 'p1', title: 'Agreement', label: '11.2', sub: null, date: null, projectName: 'Qamar patient portal', archived: false, ...more }) as Source;

describe('what an answer rests on', () => {
  it('numbers each quote once, in the order it is first rested on, and counts each record once', () => {
    const [a, b] = [source('a'), source('b')];
    const { sentences, sources, records } = sourcesOf([
      { text: 'One.', quotes: [{ quote: 'ten working days', source: a }] },
      { text: 'Two.', quotes: [{ quote: 'seven weeks', source: b }, { quote: 'ten working days', source: a }] },
      { text: 'Three.', quotes: [{ quote: 'in writing', source: a }] },
    ] as Parameters<typeof sourcesOf>[0]);
    expect(sentences.map((s) => s.rests)).toEqual([[1], [2, 1], [3]]);
    expect(sources.map((s) => s.quote)).toEqual(['ten working days', 'seven weeks', 'in writing']);
    expect(records).toBe(2);
  });

  it('says which part of a sentence the record’s own figure stands in', () => {
    const { sentences } = sourcesOf([{ text: 'Approval took seven weeks, not two.', quotes: [{ quote: 'seven weeks after our request', source: source('a') }] }] as Parameters<typeof sourcesOf>[0]);
    expect(sentences[0]?.answers).toBe('seven weeks');
  });

  it('opens each kind of record in its own place', () => {
    expect(sourceHref(source('a'), 'ten & more')).toBe('/plan/documents/doc-1?passage=a&quote=ten%20%26%20more');
    expect(sourceHref(source('d', { kind: 'decision' }), '')).toBe('/plan/decisions/d');
    expect(sourceHref(source('r', { kind: 'change_request' }), '')).toBe('/plan/scope/changes/r');
    expect(['report', 'closure_pack', 'letter'].map((sub) => sourceHref(source('o', { kind: 'outgoing', sub }), ''))).toEqual(['/report/reports/o', '/report/stages/closure/o', '/plan/documents/outgoing/o']);
    expect(sourceHref(source('l', { kind: 'org_lesson' }), '')).toBe('/knowledge/lessons/l');
    expect(sourceHref(source('b', { kind: 'library' }), '')).toBe('/knowledge/library/b');
  });
});
