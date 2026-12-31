import { describe, expect, it } from 'vitest';
import type { LaidReport } from '../data';
import { arranged, leadOf, onLine, sheetOfLaid, sheetOfLink, type LinkVersion } from './parts';

const KICK = '01a2309e-73b8-7578-8662-f3d6265c8786';
const DESIGN = '01a2309e-f419-72ec-8e25-5f036e8f3879';
const REVIEW = '01a2309e-3702-76e2-ad0c-39ed373ac0e7';
const own = (id: string) => id.replaceAll('-', '_');

const figure = (key: string, value: string) => ({ key, label: value, unit: 'date', value, raw: null, computed: null, computedText: value, edited: null, editable: true, source: null });
const line = (text: string, recordId: string | null) => ({ text, recordId, source: null, flagged: false });
const block = (key: string, heading: string, over: object = {}) => ({ key, heading, flag: null, figures: [], chart: null, empty: null, lines: [], leftOut: false, ...over });
const chart = {
  kind: 'milestones',
  alt: 'Milestones',
  today: '2027-03-10',
  milestones: [
    { id: DESIGN, name: 'Solution design accepted', date: '2027-03-07', done: false, late: true, dateText: '7 March' },
    { id: KICK, name: 'Project kick-off', date: '2027-01-21', done: true, dateText: '21 January' },
  ],
} as never;

const laid = {
  language: 'en',
  title: 'Client progress report',
  period: '10 January to 10 March 2027',
  meta: [],
  blocks: [
    block('heading', ''),
    block('summary', 'Summary'),
    block('changes', 'Changes', { empty: 'Nothing to report here for this period.' }),
    block('milestones', 'Milestones', {
      chart,
      lines: [line('Project kick-off: done on 21 January 2027.', KICK), line('Solution design accepted: due 7 March 2027, 3 days late.', DESIGN)],
      figures: [figure(`milestones.${own(KICK)}.done_on`, '21 January 2027'), figure(`milestones.${own(DESIGN)}.due`, '7 March 2027')],
    }),
    block('issues', 'Open issues', { leftOut: true }),
    block('we_owe', 'What we owe you', { lines: [line('Solution design accepted: due 7 March 2027.', DESIGN)] }),
    block('you_owe', 'What we need from you', { lines: [line('Client review: due 28 February 2027.', REVIEW), line('This is what is due by 11 May 2027.', null)] }),
  ],
} as unknown as LaidReport;

const linked: LinkVersion = {
  language: 'en',
  title: 'Client progress report',
  period: '10 January to 10 March 2027',
  blocks: [
    { type: 'heading', text: 'Summary' },
    { type: 'paragraph', text: 'The design is late.', field: 'summary' },
    { type: 'list', items: ['Integration is next.'], field: 'points' },
    { type: 'heading', text: 'Changes' },
    { type: 'paragraph', text: 'Nothing to report here for this period.' },
    { type: 'heading', text: 'Milestones' },
    { type: 'list', items: ['Project kick-off: done on 21 January 2027.', 'Solution design accepted: due 7 March 2027, 3 days late.'], field: 'milestones.items' },
    { type: 'chart', chart },
  ],
} as unknown as LinkVersion;

describe('a report as its sheet shows it', () => {
  it('sets the name apart, before its first colon or the end of its own sentence', () => {
    expect(leadOf('Solution design accepted: due 7 March 2027.', 'milestones')).toBe('Solution design accepted');
    expect(leadOf('\u2068Solution design accepted\u2069: الموعد 7 مارس 2027.', 'milestones')).toBe('\u2068Solution design accepted\u2069');
    expect(leadOf('Annex A is missing. It names the scope.', 'issues')).toBe('Annex A is missing.');
    expect(leadOf('This is what is due by 11 May 2027.', 'we_owe')).toBe('');
    // In a register the name is a sentence, whatever is said with a colon after it.
    expect(leadOf('Patients see their results sooner. Met. Reached its target on 31 December 2026: 2.0 days against 2.0.', 'benefits')).toBe('Patients see their results sooner.');
  });

  it('leaves out what its reader does not get, and gathers the parts with nothing to say', () => {
    const sheet = sheetOfLaid(laid, null);
    expect(sheet.nothing).toEqual([{ key: 'changes', heading: 'Changes' }]);
    expect(sheet.parts.map((p) => p.key)).toEqual(['milestones', 'we_owe', 'you_owe']);
    expect(sheet.opening).toEqual({ summary: null, points: [] });
  });

  it('marks a figure in the line of its own record, and only there', () => {
    const lines = sheetOfLaid(laid, null).parts[0]!.pieces.flatMap((p) => (p.kind === 'line' ? [p.of] : []));
    expect(lines.map((l) => l.marks.map((m) => [m.id, l.text.slice(m.start, m.end)]))).toEqual([[[`milestones.${own(KICK)}.done_on`, '21 January 2027']], [[`milestones.${own(DESIGN)}.due`, '7 March 2027']]]);
  });

  it('puts what the client owes first, beside what we owe, and the rest after in the report’s own order', () => {
    const { owed, rest } = arranged(sheetOfLaid(laid, null));
    expect(owed.map((p) => p.key)).toEqual(['you_owe', 'we_owe']);
    expect(rest.map((p) => p.key)).toEqual(['milestones']);
  });

  it('is the same sheet from the frozen copy that a link opens', () => {
    const [app, link] = [sheetOfLaid(laid, { summary: { text: 'The design is late.' }, points: [{ text: 'Integration is next.' }] } as never), sheetOfLink(linked)];
    expect(link.opening).toEqual(app.opening);
    expect(link.nothing.map((n) => n.heading)).toEqual(app.nothing.map((n) => n.heading));
    const said = (sheet: typeof app) => sheet.parts.find((p) => p.key === 'milestones')!.pieces.flatMap((p) => (p.kind === 'line' ? [[p.of.lead, p.of.text]] : []));
    expect(said(link)).toEqual(said(app));
  });

  it('lists no figure over the sentence that says it', () => {
    const status = { ...laid, blocks: [block('status', 'Status', { lines: [line('At risk, since 8 March 2027.', null)], figures: [figure('status.since', '8 March 2027'), figure('status.health', '71%')] })] } as unknown as LaidReport;
    expect(sheetOfLaid(status, null).parts[0]!.pieces[0]).toMatchObject({ kind: 'figures', rows: [{ value: '71%' }] });
  });

  it('gives each milestone of the drawing its own sentence, by its day', () => {
    for (const sheet of [sheetOfLaid(laid, null), sheetOfLink(linked)]) {
      const lines = sheet.parts[0]!.pieces.flatMap((p) => (p.kind === 'line' ? [p.of] : []));
      const placed = onLine(chart, lines);
      expect(placed.marks.map(({ mark, line: says }) => [mark.id, says?.lead])).toEqual([[KICK, 'Project kick-off'], [DESIGN, 'Solution design accepted']]);
      expect(placed.rest).toEqual([]);
    }
  });
});
