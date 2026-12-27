import type { ContractItemKind } from '@almodeer/domain';
import { describe, expect, it } from 'vitest';
import { byHandWords, handAdded, handSaid } from './byHandWords';
import { ISOLATE_END, ISOLATE_START } from './format';

const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '').replaceAll('\u00a0', ' ');

describe('a fact added by hand', () => {
  it('stands under the name of who added it, with the day', () => {
    const of = { by: 'Layla Haddad', on: '2027-03-04' };
    expect([handSaid('en', of), handSaid('ar', of)].map(plain)).toEqual(['Added by hand: Layla Haddad, 4 Mar 2027', 'إضافة يدوية: Layla Haddad، 4 مارس 2027']);
  });

  it('gives the day alone where the name isn’t known, and no comma waits for it', () => {
    const of = { by: null, on: '2027-03-04' };
    expect([handSaid('en', of), handSaid('ar', of)].map(plain)).toEqual(['Added by hand on 4 Mar 2027', 'إضافة يدوية في 4 مارس 2027']);
  });

  it('is named once it is there where it has a name, and is said by what it is where its words are a sentence', () => {
    expect(plain(handAdded('en', 'deliverable', 'Training materials'))).toBe('Training materials is added');
    expect(plain(handAdded('ar', 'deliverable', 'Training materials'))).toBe('أُضيف المُخرَج Training materials');
    expect(handAdded('en', 'acceptance_criterion', 'It opens in two seconds')).toBe('The acceptance test is added');
    expect(handAdded('ar', 'acceptance_criterion', 'يفتح خلال ثانيتين')).toBe('أُضيف معيار القبول');
  });

  it('can be of every kind that the contract gives, each with its words in both languages', () => {
    for (const locale of ['en', 'ar'] as const) {
      const w = byHandWords(locale);
      const kinds = Object.keys({ deliverable: 0, acceptance_criterion: 0, obligation: 0, milestone: 0, payment_term: 0, penalty: 0, scope: 0, party: 0, agreement: 0 } satisfies Record<ContractItemKind, 0>) as ContractItemKind[];
      for (const kind of kinds) for (const of of [w.kinds, w.titles, w.added]) expect(of[kind], `${locale} ${kind}`).toMatch(/\S/);
    }
  });
});
