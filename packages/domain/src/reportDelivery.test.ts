import { describe, expect, it } from 'vitest';
import {
  dayOnCalendar,
  exportLanguages,
  FrozenReportContent,
  LIVE_LINK_DAYS,
  liveLinkState,
  Recipient,
  shareChoices,
  templateFits,
  templateLanguage,
  validLinkDays,
} from './reportDelivery';

describe('the languages a report is exported in', () => {
  it('offers each language and both side by side for a report in both, and only its own otherwise', () => {
    expect(exportLanguages('both')).toEqual(['en', 'ar', 'both']);
    expect(exportLanguages('en')).toEqual(['en']);
    expect(exportLanguages('ar')).toEqual(['ar']);
  });
});

describe('organisation templates at export', () => {
  const word = { type: 'docx' as const, language: 'en' as const };
  const deck = { type: 'pptx' as const, language: 'both' as const };
  const potx = { type: 'potx' as const, language: 'ar' as const };

  it('offers a Word template for Word and for the PDF it brands, never for PowerPoint', () => {
    expect(templateFits(word, { format: 'docx', language: 'en' })).toBe(true);
    expect(templateFits(word, { format: 'pdf', language: 'en' })).toBe(true);
    expect(templateFits(word, { format: 'pptx', language: 'en' })).toBe(false);
  });

  it('offers a PowerPoint file or template for PowerPoint only, in the language its fields fill', () => {
    expect(templateFits(deck, { format: 'pptx', language: 'both' })).toBe(true);
    expect(templateFits(deck, { format: 'pptx', language: 'en' })).toBe(false);
    expect(templateFits(potx, { format: 'pptx', language: 'ar' })).toBe(true);
    expect(templateFits(potx, { format: 'pdf', language: 'ar' })).toBe(false);
    expect(templateFits(word, { format: 'docx', language: 'ar' })).toBe(false);
  });

  it('stores a template for the languages its fields name, or the one chosen when they name none', () => {
    expect(templateLanguage(['project.name', 'summary.en', 'summary.ar'], 'en')).toBe('both');
    expect(templateLanguage(['summary.ar', 'project.name'], 'en')).toBe('ar');
    expect(templateLanguage(['status.word.en'], 'ar')).toBe('en');
    expect(templateLanguage(['project.name', 'summary'], 'ar')).toBe('ar');
  });
});

describe('who may read a report in the app', () => {
  it('lists each role with what keeps it from reading, the sponsor never refused', () => {
    expect(
      shareChoices([
        { role: 'team', reason: 'budget' },
        { role: 'observer', reason: 'budget' },
        { role: 'team', reason: 'decisions' },
        { role: 'team', reason: 'needs_from_sponsor' },
      ]),
    ).toEqual([
      { role: 'team', refused: ['budget', 'decisions', 'pm_needs'] },
      { role: 'sponsor', refused: [] },
      { role: 'observer', refused: ['budget'] },
    ]);
  });

  it('keeps a recipient’s name and party, refusing one without either', () => {
    expect(Recipient.parse({ name: ' Salma Rahman ', party: 'Qamar Health Cluster' })).toEqual({ name: 'Salma Rahman', party: 'Qamar Health Cluster' });
    expect(Recipient.safeParse({ name: '', party: 'Qamar Health Cluster' }).success).toBe(false);
    expect(Recipient.safeParse({ name: 'Salma Rahman', party: 'Qamar', email: 'salma@qamar-health.example' }).success).toBe(false);
  });
});

describe('the live link', () => {
  it('lives 1 to 90 days, 30 by default', () => {
    expect(LIVE_LINK_DAYS.standard).toBe(30);
    expect([0, 1, 30, 90, 91, 7.5].map(validLinkDays)).toEqual([false, true, true, true, false, false]);
  });

  it('is live until it expires or is revoked', () => {
    const now = new Date('2027-03-10T09:00:00Z');
    expect(liveLinkState({ expiresAt: new Date('2027-03-17T09:00:00Z'), revokedAt: null }, now)).toBe('live');
    expect(liveLinkState({ expiresAt: new Date('2027-03-10T09:00:00Z'), revokedAt: null }, now)).toBe('expired');
    expect(liveLinkState({ expiresAt: new Date('2027-03-17T09:00:00Z'), revokedAt: new Date('2027-03-11T09:00:00Z') }, now)).toBe('revoked');
  });

  it('dates what happened on the project’s calendar, the pinned today standing in for the real one', () => {
    expect(dayOnCalendar('2026-12-11', '2026-12-11', '2027-03-10')).toBe('2027-03-10');
    expect(dayOnCalendar('2026-12-18', '2026-12-11', '2027-03-10')).toBe('2027-03-17');
    expect(dayOnCalendar('2027-03-17', '2027-03-10', '2027-03-10')).toBe('2027-03-17');
  });
});

describe('a report’s frozen content', () => {
  it('reads blocks with their words in each language, and keeps what the database checks', () => {
    const content = FrozenReportContent.parse({
      kind: 'report',
      blocks: [{ key: 'summary', heading: { en: 'Summary', ar: 'الملخص' }, parts: [{ type: 'paragraph', text: { en: 'On track.', ar: 'في المسار.' }, field: 'summary' }] }, { key: 'heading' }],
      figures: { 'budget.total': { value: '360000000', edited: false, label: { en: 'Budget' }, shown: { en: 'SAR 3,600,000.00' } } },
      entries: [],
      includedOnPurpose: [],
    });
    expect(content.blocks[1]).toEqual({ key: 'heading', parts: [] });
    expect(content.figures['budget.total']!.shown.en).toBe('SAR 3,600,000.00');
  });

  it('refuses a ring as a chart', () => {
    const ring = { type: 'chart', chart: { en: { kind: 'ring', title: 'Schedule', alt: 'Schedule' } } };
    expect(FrozenReportContent.safeParse({ kind: 'report', blocks: [{ key: 'status', parts: [ring] }] }).success).toBe(false);
  });
});
