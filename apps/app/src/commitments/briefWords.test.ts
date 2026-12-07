import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { briefTitle, briefWho, owedBySide } from './briefWords';

describe('who a meeting brief is with, in the reader’s language', () => {
  it('words a sponsor meeting with no sponsor named in Arabic, with no English in it', () => {
    const brief = { title: null, with: 'sponsor' as const, who: [] };
    expect(briefTitle('ar', ar, brief)).toBe('اجتماع مع الراعي');
    expect(briefWho('ar', ar, brief)).not.toMatch(/[A-Za-z]/);
    expect(briefTitle('en', en, brief)).toBe('Meeting with the sponsor');
  });

  it('joins several sponsors the way each language does', () => {
    const brief = { title: null, with: 'sponsor' as const, who: ['عمر صالح', 'سارة علي'] };
    // Each sponsor's name stays on one line: the space inside a name does not break.
    expect(briefWho('ar', ar, brief)).toBe('عمر\u00A0صالح وسارة\u00A0علي');
    expect(briefWho('en', en, { ...brief, who: ['Omar Saleh', 'Sara Ali'] })).toBe('Omar Saleh and Sara Ali');
  });

  it('names the party, from the brief or from the list of briefs, and the team in words', () => {
    expect(briefTitle('en', en, { title: null, with: 'client', who: ['Qamar Health Cluster'] })).toBe('Meeting with Qamar Health Cluster');
    expect(briefTitle('en', en, { title: null, with: 'vendor', partyName: 'Nuvola Hosting' })).toBe('Meeting with Nuvola Hosting');
    expect(briefWho('ar', ar, { title: null, with: 'team', who: [] })).toBe('الفريق');
    expect(briefTitle('en', en, { title: 'Steering committee', with: 'sponsor', who: [] })).toBe('Steering committee');
  });
});

describe('who owes an obligation, by name (UX-07)', () => {
  const sides = { supplier: 'Sarab Systems', client: 'Qamar Health Cluster' };

  it('names our organisation and the client instead of the contract’s role words', () => {
    expect(owedBySide('en', en, 'supplier', sides)).toBe('Sarab Systems');
    expect(owedBySide('en', en, 'client', sides)).toBe('Qamar Health Cluster (client)');
    expect(owedBySide('ar', ar, 'client', sides)).toBe('العميل (\u2068Qamar Health Cluster\u2069)');
    expect(owedBySide('ar', ar, 'supplier', sides)).toBe('\u2068Sarab Systems\u2069');
  });

  it('never calls our side the vendor’s word in Arabic when no party is named', () => {
    const none = { supplier: null, client: null };
    expect(owedBySide('ar', ar, 'supplier', none)).toBe('مزوّد الخدمة');
    expect(owedBySide('ar', ar, 'supplier', none)).not.toBe(ar.partyKinds.vendor);
    expect(owedBySide('en', en, 'client', none)).toBe('Client');
    expect(owedBySide('ar', ar, 'both', sides)).toBe('الطرفان');
  });
});
