import { describe, expect, it } from 'vitest';
import { milestoneTrackSvg, isoOfDay } from '@almodeer/charts';
import { ar, en, formatDate } from '@almodeer/i18n';
import { reportChartSvg } from './chartSvg';
import { allowedShare, linkLine, recipientLabel, shareTicks, templateLabel, templatesFor, titleIn, type LinkHistory } from './words';

const FSI = '⁨';
const PDI = '⁩';

describe('a live link’s history line', () => {
  const link: LinkHistory = { madeBy: 'Layla Haddad', madeOn: '2027-03-10', expiresOn: '2027-03-17', revokedOn: null, state: 'live', opens: 2, lastOpenedOn: '2027-03-12' };

  it('says who made it, when it expires and how often it was opened', () => {
    expect(linkLine('en', en, link)).toBe('Link made by Layla Haddad on 10 March 2027, expires 17 March 2027; opened 2 times, last on 12 March 2027.');
    expect(linkLine('en', en, { ...link, opens: 1, lastOpenedOn: '2027-03-10' })).toBe('Link made by Layla Haddad on 10 March 2027, expires 17 March 2027; opened once, on 10 March 2027.');
  });

  it('ends “not opened yet” before the first open, and says when it expired or was revoked', () => {
    expect(linkLine('en', en, { ...link, opens: 0, lastOpenedOn: null })).toBe('Link made by Layla Haddad on 10 March 2027, expires 17 March 2027; not opened yet.');
    expect(linkLine('en', en, { ...link, state: 'expired' })).toBe('Link made by Layla Haddad on 10 March 2027, expired 17 March 2027; opened 2 times, last on 12 March 2027.');
    expect(linkLine('en', en, { ...link, state: 'revoked', revokedOn: '2027-03-11' })).toBe('Link made by Layla Haddad on 10 March 2027, revoked on 11 March 2027; opened 2 times, last on 12 March 2027.');
  });

  it('reads in Arabic with the name kept whole and in its own direction', () => {
    const made = formatDate('ar', '2027-03-10', 'long');
    const expires = formatDate('ar', '2027-03-17', 'long');
    const last = formatDate('ar', '2027-03-12', 'long');
    expect(linkLine('ar', ar, link)).toBe(`الرابط من إنشاء ${FSI}Layla Haddad${PDI} في ${made}، وينتهي في ${expires}؛ مرات الفتح: 2، آخرها في ${last}.`);
    expect(linkLine('ar', ar, { ...link, opens: 0, lastOpenedOn: null })).toBe(`الرابط من إنشاء ${FSI}Layla Haddad${PDI} في ${made}، وينتهي في ${expires}؛ لم يُفتح بعد.`);
  });
});

describe('templates offered at export', () => {
  const templates = [
    { id: 'word', name: 'sarab-report', type: 'docx' as const, language: 'en' as const },
    { id: 'deck', name: 'sarab-steering', type: 'pptx' as const, language: 'en' as const },
    { id: 'both', name: 'sarab-bilingual', type: 'docx' as const, language: 'both' as const },
  ];

  it('offers the Word template for Word and the PDF, the PowerPoint one for PowerPoint, each in its language', () => {
    expect(templatesFor(templates, { format: 'pdf', language: 'en' }, null).map((t) => t.id)).toEqual(['word']);
    expect(templatesFor(templates, { format: 'pptx', language: 'en' }, null).map((t) => t.id)).toEqual(['deck']);
    expect(templatesFor(templates, { format: 'docx', language: 'both' }, null).map((t) => t.id)).toEqual(['both']);
    expect(templatesFor(templates, { format: 'docx', language: 'ar' }, null)).toEqual([]);
  });

  it('puts the template the report was prepared with first', () => {
    const two = [...templates, { id: 'word2', name: 'sarab-plain', type: 'docx' as const, language: 'en' as const }];
    expect(templatesFor(two, { format: 'docx', language: 'en' }, 'word2').map((t) => t.id)).toEqual(['word2', 'word']);
  });

  it('names a template with its kind, the name in its own direction in Arabic', () => {
    expect(templateLabel('en', en, templates[1]!)).toBe('sarab-steering (PowerPoint)');
    expect(templateLabel('ar', ar, templates[0]!)).toBe(`${FSI}sarab-report${PDI} (Word)`);
  });
});

describe('marking a report sent', () => {
  it('names a recipient with their party', () => {
    expect(recipientLabel('en', en, { name: 'Salma Rahman', party: 'Qamar Health Cluster' })).toBe('Salma Rahman, Qamar Health Cluster');
    expect(recipientLabel('ar', ar, { name: 'Salma Rahman', party: 'Qamar Health Cluster' })).toBe(`${FSI}Salma Rahman${PDI}، ${FSI}Qamar Health Cluster${PDI}`);
  });

  it('greys out the team and observers with the database’s reasons, in words', () => {
    const refusals = [
      { role: 'team' as const, reason: 'budget' as const },
      { role: 'observer' as const, reason: 'budget' as const },
    ];
    expect(shareTicks('en', refusals)).toEqual([
      { role: 'team', reasons: ['Holds budget figures, which the team does not see.'] },
      { role: 'sponsor', reasons: [] },
      { role: 'observer', reasons: ['Holds budget figures, which observers do not see.'] },
    ]);
    expect(shareTicks('ar', refusals)[0]!.reasons).toEqual([ar.reporting.shareRefusals.team.budget]);
    expect(shareTicks('en', [{ role: 'team', reason: 'needs_from_sponsor' }])[0]!.reasons).toEqual(['Holds what the project manager needs from the sponsor, which is for the sponsor.']);
  });

  it('never sends a refused tick', () => {
    expect(allowedShare(['team', 'sponsor', 'observer'], [{ role: 'team', reason: 'budget' }])).toEqual(['sponsor', 'observer']);
  });
});

describe('a report’s title on the sheets', () => {
  it('is in the reader’s language when the report is written in it, else the document’s own', () => {
    const report = { title: 'Progress report 1', titles: { en: 'Progress report 1', ar: 'تقرير التقدّم 1' } };
    expect(titleIn('ar', report)).toBe('تقرير التقدّم 1');
    expect(titleIn('ar', { title: 'Steering pack', titles: { en: 'Steering pack' } })).toBe('Steering pack');
    expect(titleIn('en', { title: 'Weekly status', titles: null })).toBe('Weekly status');
  });
});

describe('a chart on the live link page', () => {
  it('is the drawing packages/charts makes from the same data at the same width', () => {
    const chart = {
      kind: 'milestones' as const,
      title: 'Solution design accepted is late.',
      alt: 'Solution design accepted late, due 7 March 2027.',
      today: '2027-03-10',
      contractDate: '2027-08-31',
      words: { today: 'Today', contract: 'Contract date · 31 Aug 2027' },
      milestones: [{ id: 'm2', name: 'Solution design accepted', date: '2027-03-07', done: false, late: true, dateText: '7 Mar 2027 · Late' }],
    };
    const month = (day: number) => formatDate('en', isoOfDay(day), 'month');
    expect(reportChartSvg(chart, 640, 'en').svg).toBe(milestoneTrackSvg({ ...chart, width: 640, month, dir: 'ltr' }).svg);
  });
});
