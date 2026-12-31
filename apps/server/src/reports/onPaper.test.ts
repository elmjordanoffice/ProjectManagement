import { describe, expect, it } from 'vitest';
import { outsidePaper, ReportPapers, samePage, type PaperPart, type PaperPiece, type PaperRow, type PaperWords, type ReportPaper } from '@almodeer/domain';
import { unlinkedWords, type Locale } from '@almodeer/i18n';
import type { ContentBlock, ListBlock, ReportContent } from './content';
import { titleIn } from './frozen';
import { layoutReport, reportTitle } from './layout';
import { fitsOn, ONE_PAGE, ONE_PAGE_ACROSS } from './measure';
import { papersOf } from './onPaper';
import { clientSample, inItsFirstDays, sponsorSample } from './paperSample';

const plain = (s: string | null | undefined) => (s ?? '').replace(/[\u2066-\u2069\u200e\u200f\u2060]/g, '').replaceAll('\u00a0', ' ');
const composed = (content: ReportContent) => papersOf(content, (['en', 'ar'] as const).map((locale) => layoutReport(content, { locale, title: titleIn(content, reportTitle('en', content.reportKind, content.date, null), locale) })));
const paper = (content: ReportContent, locale: Locale = 'en'): ReportPaper => composed(content)[locale]!;
const part = (p: ReportPaper, block: string): PaperPart => p.parts.find((x) => x.blocks.includes(block))!;
const said = (r: PaperRow) => [r.day.text, r.name, r.state?.text, r.end?.text, r.note?.text].map(plain).filter(Boolean).join(' | ');
const rows = (p: ReportPaper, block: string): string[] => {
  const x = part(p, block);
  return x.kind === 'dates' || x.kind === 'rows' ? x.rows.map(said) : [];
};
const list = (blocks: ContentBlock[], key: ContentBlock['key']) => blocks.find((b) => b.key === key) as ListBlock;

describe('a client’s report on its paper', () => {
  const [en, ar] = [paper(clientSample()), paper(clientSample(), 'ar')];

  it('opens with what the manager wrote, and goes on from it', () => {
    expect(plain(en.title)).toBe('Progress report to Qamar Health Cluster');
    expect(plain(en.head)).toBe('The solution design was due on 7 March and is still being written. It hasn’t reached you for review yet.');
    expect(en.sub).toBe('Integration, the next milestone, is due on 30\u00a0April.');
    expect(ar.head).toContain('7\u00a0مارس');
  });

  it('asks before it tells, and has nothing asked of them while ours comes first', () => {
    expect(en.parts.map((x) => x.heading)).toEqual(['What we need from you', 'Where the work stands', 'A risk to the work']);
    expect(rows(en, 'you_owe')).toEqual(['No day yet | Client review of the design | Nothing to do yet: our part comes first. First agreed for 28 February.']);
    expect(plain((part(en, 'you_owe') as { more: string }).more)).toBe('1 more after 11 May.');
  });

  it('has the contract’s day in the first column whatever became of it, and what happened beside the name', () => {
    expect(part(en, 'milestones')).toMatchObject({ cols: { day: 'Contract', end: 'Clause', quiet: false }, now: { before: 2, words: 'This report' } });
    expect(rows(en, 'milestones')).toEqual([
      '17 January | Project kick-off | Done 21 January | Annex B, M1',
      '7 March | Solution design accepted | Not done yet | Annex B, M2',
      '5 April | The next progress report | Clause 7.1',
      '30 April | Integration complete | Annex B, M3',
      '15 or 22 June | Release for user acceptance testing | Clause 4.3 or Annex B, M4',
      '3 August | User acceptance testing complete | Annex B, M5',
      '31 August | Go-live | Clause 4.4',
    ]);
    // Each milestone once, though we owe two of them as well.
    expect(part(en, 'milestones').blocks).toEqual(['milestones', 'we_owe', 'coming_up']);
  });

  it('never says by how much we are late, nor when we expect to be done', () => {
    const all = plain(JSON.stringify([en, ar]));
    expect(all).not.toMatch(/\blate\b|expected|passed"|متأخر|المتوق/i);
  });

  it('says in one line what has nothing to say', () => {
    expect(en.quiet.map((q) => plain(q.words.text))).toEqual(['Nothing this period: change requests, deliveries and acceptances, payments.']);
    expect(ar.quiet.map((q) => plain(q.words.text))).toEqual(['لا جديد في هذه الفترة: طلبات التغيير، التسليمات والقبول، الدفعات.']);
  });

  it('has no note of ours, and nothing that leads to a record once it leaves', () => {
    expect(en.notes).toEqual([]);
    expect(JSON.stringify(outsidePaper(en))).not.toMatch(/marks|"id"|"from"/);
  });

  it('calls what it leaves out among the dates ours, and says nothing of what comes next beside them', () => {
    const more = (locale: Locale, later: number) => plain((part(paper(clientSample((_s, blocks) => blocks.flatMap((b) => (b.key === 'we_owe' ? [{ ...b, upTo: { on: '2027-05-11', later: later + 3, undated: 0, cut: 0, besides: { later, undated: 0 } } }] : b.key === 'coming_up' ? [{ ...b, rows: [] }] : [b])) as ContentBlock[]), locale), 'milestones') as { more: string }).more);
    expect([more('en', 2), more('en', 1), more('ar', 2), more('ar', 3)]).toEqual(['2 more commitments of ours are due after 11 May.', '1 more commitment of ours is due after 11 May.', 'التزامان آخران علينا بعد 11 مايو.', '3 التزامات أخرى علينا بعد 11 مايو.']);
    const bare = paper(clientSample((_s, blocks) => blocks.map((b) => (b.key === 'coming_up' ? { ...b, rows: [] } : b)) as ContentBlock[]));
    expect(plain(bare.quiet.map((q) => q.words.text).join(' '))).toBe('Nothing this period: change requests, deliveries and acceptances, payments.');
  });

  it('marks each figure once, in the line of its own record alone', () => {
    const marks = (x: PaperPart): [string, string][] => (x.kind === 'dates' || x.kind === 'rows' ? x.rows.flatMap((r) => [r.day, r.state, r.note, r.end].flatMap((w) => (w?.marks ?? []).map((m): [string, string] => [m.id, plain(w!.text.slice(m.start, m.end))]).filter(([id]) => (expect(id).toContain(`.${r.id}.`), true)))) : []);
    expect(marks(part(en, 'milestones')).filter(([id]) => /\.m[12]\./.test(id))).toEqual([['milestones.m1.due', '17 January'], ['milestones.m1.done', '21 January'], ['milestones.m2.due', '7 March']]);
    for (const p of [en, ar]) {
      const all = p.parts.flatMap(marks).map(([id]) => id);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('reads whole with nothing asked and nothing late', () => {
    const calm = clientSample((_s, blocks) => blocks.map((b) => (b.key === 'you_owe' ? { ...b, rows: [], upTo: undefined } : b.key === 'milestones' ? { ...b, rows: b.rows.filter((r) => r.id !== 'm2') } : b.key === 'we_owe' ? { ...b, rows: b.rows.slice(1) } : b)) as ContentBlock[]);
    const p = paper({ ...calm, words: {} });
    expect(p.parts.map((x) => x.heading)).toEqual(['Where the work stands', 'A risk to the work']);
    expect(plain(p.quiet[0]!.words.text)).toContain('what we need from you');
    // With no words of a manager's it opens with what its own dates say.
    expect(plain(p.head)).toMatch(/Integration complete/);
    expect(plain(paper({ ...calm, words: {} }, 'ar').head)).toMatch(/Integration complete/);
  });

  it('says under the name that a day is ours alone, and has none in the contract’s column', () => {
    const p = paper(clientSample((s, blocks) => blocks.map((b) => (b.key === 'we_owe' ? { ...b, rows: [...b.rows, s.row('we_owe', 't9', 'Training for the clinicians', { due: '2027-04-12' }, { tags: ['agreed'] })] } : b))));
    expect(rows(p, 'milestones')[3]).toBe('Training for the clinicians | First agreed for 12 April.');
    expect(part(p, 'milestones')).toMatchObject({ rows: { 3: { day: { text: '' }, dayIs: 'none' } } });
  });

  it('says that there is no day only of what has none at all', () => {
    const p = paper(clientSample((s, blocks) => blocks.map((b) => (b.key === 'milestones' ? { ...b, rows: [...b.rows, s.row('milestones', 'm9', 'Second phase', {})] } : b)) as ContentBlock[]));
    expect(rows(p, 'milestones').at(-1)).toBe('No day yet | Second phase');
  });

  it('never tells them that a risk has no review day, which our own papers do', () => {
    const unreviewed = (blocks: ContentBlock[]) => blocks.map((b) => (b.key === 'risks' ? { ...b, rows: b.rows.map((r) => ({ ...r, figures: { ...r.figures, review: null } })) } : b)) as ContentBlock[];
    for (const locale of ['en', 'ar'] as const) expect(part(paper(clientSample((_s, blocks) => unreviewed(blocks)), locale), 'risks')).toMatchObject({ rows: [{ day: { text: '' }, dayIs: 'none' }] });
    expect(rows(paper(sponsorSample((_s, blocks) => unreviewed(blocks))), 'risks')[0]).toMatch(/^No review day \| /);
  });
});

describe('the sponsor’s one page', () => {
  const all = composed(sponsorSample());
  const [en, ar] = [all.en!, all.ar!];

  it('says the status and why, then what it asks, the finish and the cost, the dates and the risks', () => {
    expect(plain(en.title)).toBe('One page for Omar Saleh, sponsor');
    // Slides are no page, and nothing else that the paper says calls it one.
    expect([en, ar].map((p) => plain(p.titleOnSlides))).toEqual(['For Omar Saleh, sponsor', 'إلى Omar Saleh، الراعي']);
    expect([en, ar, all.both!.en, all.both!.ar].filter((p) => /\bpage\b|صفحة/i.test(JSON.stringify({ ...p, title: '' })))).toEqual([]);
    expect(plain(en.head)).toBe('At risk since 8 March: Solution design accepted is past its date in the contract.');
    expect(en.parts.map((x) => x.heading)).toEqual(['What we need from you', 'The finish and the cost', 'The dates', 'What could make it worse']);
    expect(rows(en, 'needs_from_sponsor')).toEqual([
      'By 15 March | Add a second developer to the integration with the hospital information system for eight weeks? | Your approval\nasked 9 March',
      'By 24 March | Ask Qamar for the interface specification of the hospital information system | Escalated to you\nasked 9 March',
    ]);
  });

  it('opens with "No status yet" in a project’s first days, with what builds up against the first one and the day it starts to count', () => {
    const first = composed(sponsorSample(inItsFirstDays));
    expect([first.en!, first.ar!].map((p) => [plain(p.head), plain(p.sub)])).toEqual([
      ['No status yet.', 'Go-live lands 26 days after its contract date. If that stays so, the status is At risk from 24 March 2027.'],
      ['لا حالة بعد.', 'يقع موعد Go-live بعد موعد العقد بـ26 يومًا. وإذا بقي الأمر كذلك، تصبح الحالة «معرّض للخطر» من 24 مارس 2027.'],
    ]);
    // Under an opening somebody wrote it stands as the status does, and it is never said to be on track.
    const written = paper({ ...sponsorSample(inItsFirstDays), words: { en: { summary: { text: 'The plan is made.', refs: [], origin: 'added', by: 'Layla Haddad' }, points: [], slides: [], kept: 0, dropped: 0, handWritten: false, linesKey: null } } } as ReportContent);
    expect(written.head).toBe('The plan is made.');
    const [status] = (part(written, 'status') as Extract<PaperPart, { kind: 'facts' }>).facts;
    expect([status!.label, status!.value.text, plain(status!.note!.text)]).toEqual(['Status', 'No status yet', plain(first.en!.sub)]);
    expect(JSON.stringify(first)).not.toMatch(/On track|في المسار الصحيح/);
    // The team is told that something may count, and not what; a client is told nothing.
    const as = (audience: ReportContent['audience'], blocks: ContentBlock[]) => paper({ ...sponsorSample(), reportKind: 'weekly_status', audience, blocks });
    const { blocks } = sponsorSample((s, all) => inItsFirstDays(s, all).map((b) => (b.key === 'status' ? { ...b, first: undefined } : b) as ContentBlock));
    expect(plain(as('team', blocks).head)).toBe('No status yet.');
    expect(plain(as('team', blocks).sub)).not.toMatch(/26 days|At risk/);
    expect(JSON.stringify(as('client', blocks))).not.toContain('No status yet');
  });

  it('keeps the contract’s day in the first column as the client’s paper does, and marks only a passed one, with its word', () => {
    expect(part(en, 'milestones')).toMatchObject({ cols: { day: 'Contract', end: 'Earliest, if the rest goes to plan' } });
    // A day the app worked out is the earliest there is; "expected" is said only of a day its owner gave.
    expect(part(ar, 'milestones')).toMatchObject({ cols: { end: 'أقرب موعد إذا سار باقي العمل وفق الخطة' } });
    expect(plain(JSON.stringify([en, ar].map(outsidePaper), (key, value) => (key === 'blocks' ? undefined : value)))).not.toMatch(/expected|المتوق|متوق/i);
    expect(rows(en, 'milestones').slice(0, 3)).toEqual(['17 January | Project kick-off | Done 21 January', '7 March | Solution design accepted | Late | 4 April', '30 April | Integration complete | 30 May']);
    expect((part(en, 'milestones') as { rows: PaperRow[] }).rows.filter((r) => r.dayIs === 'passed').map((r) => plain(r.state!.text))).toEqual(['Late']);
  });

  it('says of a milestone that no work leads to why no day stands at the end of its row', () => {
    const apart = composed(
      sponsorSample((_s, blocks) => {
        const row = list(blocks, 'milestones').rows.find(({ id }) => id === 'm3')!;
        row.tags = ['unlinked'];
        list(blocks, 'milestones_expected').rows = list(blocks, 'milestones_expected').rows.filter(({ id }) => id !== 'm3');
        return blocks;
      }),
    );
    const its = (p: ReportPaper) => rows(p, 'milestones').find((r) => r.includes('Integration complete'));
    expect([its(apart.en!), its(apart.ar!)]).toEqual(['30 April | Integration complete | No work leads to it yet.', '30 أبريل | Integration complete | لا عمل يوصل إليه بعد.']);
  });

  it('never tells a client that no work leads to go-live: a status put in on purpose gives the contract’s date alone (E181)', () => {
    const unlinked = (audience: ReportContent['audience'], contractDate = true) => {
      const { figures, blocks } = sponsorSample();
      const status = blocks.find((b): b is Extract<ContentBlock, { key: 'status' }> => b.key === 'status')!;
      const { word, since, contractDate: date } = status.figures;
      const held = { ...status, figures: contractDate ? { word, since, contractDate: date } : { word, since }, forecast: { ...status.forecast, case: 'unlinked', pace: null, remaining: null, against: null } } as ContentBlock;
      return (['en', 'ar'] as const).map((locale) => paper({ ...clientSample(), audience, figures: { ...clientSample().figures, ...figures }, blocks: [...clientSample().blocks, held], includedOnPurpose: ['status'] } as ReportContent, locale));
    };
    const last = (p: ReportPaper) => (part(p, 'status') as Extract<PaperPart, { kind: 'facts' }>).facts.at(-1)!;
    const said = (p: ReportPaper) => [last(p).label, plain(last(p).value.text), last(p).note && plain(last(p).note!.text)];
    const client = unlinked('client');
    expect(client.map(said)).toEqual([
      ['Contract date', '31 August', 'In the contract: Clause 4.4.'],
      ['موعد العقد', '31 أغسطس', 'في العقد: البند 4.4.'],
    ]);
    client.forEach((p, i) => expect(plain(JSON.stringify(p))).not.toContain(unlinkedWords(i ? 'ar' : 'en').title));
    // Where the contract gives no day either, nothing is said of a finish.
    for (const p of unlinked('client', false)) expect((part(p, 'status') as Extract<PaperPart, { kind: 'facts' }>).facts).toHaveLength(1);
    // Our own side's readers are told.
    expect(plain(JSON.stringify(unlinked('sponsor')[0]))).toContain('No work leads to go-live yet');
  });

  it('ends a line with what somebody wrote in the other language by that sentence’s own stop, on its own side', () => {
    const issue = (p: ReportPaper) => p.quiet.map((q) => q.words.text).find((t) => t.includes('booking flow'))!;
    expect(issue(en)).toBe('Open issue: The booking flow needs a further design round with the clinicians.');
    expect(issue(ar)).toBe('مشكلة مفتوحة: \u2068The booking flow needs a further design round with the clinicians.\u2069');
    // One written in the paper's own language ends as the paper's own words do.
    const own = paper(sponsorSample((_s, blocks) => (list(blocks, 'issues').rows.forEach((r) => (r.name = 'تأخّر تسليم الواجهات')), blocks)), 'ar');
    expect(own.quiet.map((q) => q.words.text)).toContain('مشكلة مفتوحة: \u2068تأخّر تسليم الواجهات\u2069.');
    const chosen = (source: string, locale: Locale) => paper(clientSample((s, blocks) => [...blocks, { key: 'decisions', rows: [s.row('decisions', 'd1', 'Which gateway sends the messages', { decided: '2027-03-01' }, { source, tags: ['decided'] })] }] as ContentBlock[]), locale);
    const said = (p: ReportPaper) => (part(p, 'decisions') as { rows: PaperRow[] }).rows[0]!.note!.text;
    expect(said(chosen('Keep the present gateway.', 'ar'))).toMatch(/: \u2068Keep the present gateway\.\u2069$/);
    expect(said(chosen('Keep the present gateway', 'en'))).toBe('Chosen: Keep the present gateway.');
  });

  it('says no figure of the finish and the cost twice', () => {
    for (const p of [en, ar]) {
      const { facts } = part(p, 'budget') as Extract<PaperPart, { kind: 'facts' }>;
      const all = facts.flatMap((f) => [f.value, f.note].flatMap((w) => (w?.marks ?? []).map((m) => m.id)));
      expect(all.length).toBeGreaterThan(2);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('rounds the cost only as far as the passed budget still shows', () => {
    const cost = (p: ReportPaper) => (part(p, 'budget') as Extract<PaperPart, { kind: 'facts' }>).facts[1]!;
    expect(plain(cost(en).value.text)).toBe('SAR 3.63 to 3.91 million');
    expect(plain(cost(ar).value.text)).toBe('من 3.63 إلى 3.91 مليون ريال');
    expect(plain(cost(en).note!.text)).toBe('The budget is SAR 3.6 million. By 28 February SAR 406,500 was spent for work worth SAR 374,400.');
    expect(plain(cost(ar).note!.text)).toMatch(/^الميزانية 3\.6 مليون ريال\. /);
    // The larger reports also say what each riyal of work has cost.
    const [monthly, itsArabic] = (['en', 'ar'] as const).map((locale) => paper({ ...sponsorSample(), reportKind: 'monthly' }, locale));
    expect(plain(cost(monthly!).note!.text)).toBe('The budget is SAR 3.6 million. By 28 February SAR 406,500 was spent for work worth SAR 374,400. SAR 1 of work has cost SAR 1.09.');
    expect(plain(cost(itsArabic!).note!.text)).toBe('الميزانية 3.6 مليون ريال. أُنفق حتى 28 فبراير 406,500 ريال مقابل عمل قيمته 374,400 ريال. كلّف كل ريال من العمل 1.09 ريال.');
    // Rounded, each amount still opens as the figure that it stands for.
    const marks = (words: PaperWords) => words.marks!.map((m) => [m.id, plain(words.text.slice(m.start, m.end))]);
    for (const p of [en, ar]) expect(marks(cost(p).value)).toEqual([['budget.as_budgeted', '3.63'], ['budget.forecast', '3.91']]);
    expect([marks(cost(en).note!)[0], marks(cost(ar).note!)[0]]).toEqual([['budget.total', 'SAR 3.6 million'], ['budget.total', '3.6 مليون ريال']]);
    // One riyal over the budget is told apart from it as well, and the two are said in one unit there too.
    const justOver = cost(paper(sponsorSample((s, blocks) => (s.fig('budget.as_budgeted', 'minor', '360000100', { measure: 'budget_summary' }), blocks))));
    expect(plain(justOver.value.text)).toMatch(/^SAR 3,600,001 to /);
    expect(plain(justOver.note!.text)).toMatch(/^The budget is SAR 3,600,000\. /);
  });

  it('sets the name of a benefit and what a lesson says apart from what follows, and marks their figures', () => {
    const [p, inArabic] = (['en', 'ar'] as const).map((locale) => paper(
      sponsorSample((s, blocks) => {
        const from = { measure: 'register_entry' as const, entryId: 'b1' };
        const fig = (role: string, unit: 'date' | 'text', value: string) => s.fig(`benefits.b1.${role}`, unit, value, from);
        return [
          ...blocks,
          { key: 'benefits', rows: [{ id: 'b1', name: 'Patients see their results sooner', figures: { latest: fig('latest', 'text', '2.0'), target: fig('target', 'text', '2.0'), unit: fig('unit', 'text', 'days'), met_on: fig('met_on', 'date', '2026-12-31'), met_value: fig('met_value', 'text', '2.0') }, tags: ['state_met', 'reading_met', 'quantity', 'decimals_1'], source: null }] },
          { key: 'lessons', rows: [{ id: 'l1', name: 'The interface was asked for late', figures: {}, tags: [], source: null, nextTime: 'ask in the first week' }, { id: 'l2', name: 'طُلبت الواجهة متأخرة.', figures: {}, tags: [], source: null, nextTime: null }] },
        ] as ContentBlock[];
      }),
      locale,
    ));
    const line = (block: string, of = p!, i = 0) => (part(of, block) as Extract<PaperPart, { kind: 'pieces' }>).pieces[i] as Extract<PaperPiece, { kind: 'line' }>;
    expect(line('benefits')).toMatchObject({ lead: 'Patients see their results sooner.', id: 'b1' });
    expect(line('benefits').words.marks!.map((m) => plain(line('benefits').words.text.slice(m.start, m.end)))).toContain('31 December 2026');
    expect([line('lessons').lead, line('lessons').words.text]).toEqual(['The interface was asked for late.', ' ask in the first week.']);
    // The sheet and the files set the two side by side as they are, so what is read has its space, and a figure is marked where it stands.
    for (const [of, benefit, lesson, on] of [
      [p!, 'Patients see their results sooner. Reached its target on 31 December 2026: 2.0 days against 2.0.', 'The interface was asked for late. ask in the first week.', '31 December 2026'],
      [inArabic!, 'Patients see their results sooner. بلغت المستهدف في 31 ديسمبر 2026: 2.0 days مقابل 2.0.', 'The interface was asked for late. ask in the first week.', '31 ديسمبر 2026'],
    ] as const) {
      const read = ({ lead, words }: Extract<PaperPiece, { kind: 'line' }>) => plain(`${lead}${words.text}`).replace(/[\u2068\u2069]/g, '');
      expect([read(line('benefits', of)), read(line('lessons', of)), read(line('lessons', of, 1))]).toEqual([benefit, lesson, 'طُلبت الواجهة متأخرة.']);
      const { text, marks } = line('benefits', of).words;
      expect(marks!.map((m) => plain(text.slice(m.start, m.end)))).toContain(on);
    }
  });

  it('is one page in each language with everything on it, and says what the sheet of both leaves out', () => {
    expect([en, ar].every((p) => fitsOn([p], ONE_PAGE))).toBe(true);
    expect(rows(en, 'risks')).toHaveLength(3);
    const { both } = all;
    expect(fitsOn([both!.en, both!.ar], ONE_PAGE_ACROSS)).toBe(true);
    expect(samePage(both!.en, both!.ar)).toBe(true);
    const left = 3 - rows(both!.en, 'risks').length;
    expect(plain((part(both!.en, 'risks') as { more: string }).more)).toBe(left === 1 ? '1 more risk, rated no higher, isn’t listed here.' : `${left} more risks, rated no higher, aren’t listed here.`);
    expect(ReportPapers.parse(all)).toEqual(all);
  });

  it('is still one page with long names, many dates and many risks, and counts what it leaves out as Arabic counts', () => {
    const long = (name: string) => `${name} for the outpatient clinics, the pharmacies and the emergency departments of every hospital in the cluster`;
    const heavy = (risks: number) =>
      composed(
        sponsorSample((s, blocks) => {
          list(blocks, 'milestones').rows.push(...['2027-10-03', '2027-11-07', '2027-12-05'].map((due, i) => s.row('milestones', `x${i}`, long(`Handover ${i + 1}`), { due })));
          for (const key of ['milestones', 'needs_from_sponsor'] as const) for (const r of list(blocks, key).rows.slice(0, 4)) r.name = long(r.name);
          const from = list(blocks, 'risks').rows[1]!;
          list(blocks, 'risks').rows = Array.from({ length: risks }, (_, i) => ({ ...from, id: `r${i}`, name: long(`Risk ${i + 1}`) }));
          return blocks;
        }),
      );
    const more = (p: ReportPaper, block: string) => plain((part(p, block) as { more: string | null }).more);
    for (const [risks, words] of [
      [2, 'خطر واحد آخر ليس أعلى تقييمًا، ولم يرد هنا.'],
      [3, 'خطران آخران ليسا أعلى تقييمًا، ولم يردا هنا.'],
      [6, /^5 مخاطر أخرى /],
      [13, /^12 خطرًا آخر /],
    ] as const) {
      const p = heavy(risks);
      expect(rows(p.ar!, 'risks')).toHaveLength(1);
      expect(more(p.ar!, 'risks')).toMatch(words);
      expect(samePage(p.en!, p.ar!)).toBe(true);
      const dates = part(p.ar!, 'milestones') as Extract<PaperPart, { kind: 'dates' }>;
      expect(dates.fold!.words).toMatch(/بينهما|بينها/);
      // What has passed, the next one and the last are never folded away.
      expect(rows(p.en!, 'milestones').map((r) => r.split(' | ')[0])).toEqual(expect.arrayContaining(['17 January', '7 March', '30 April', '5 December']));
    }
  });
});
