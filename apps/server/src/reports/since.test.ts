import { describe, expect, it } from 'vitest';
import type { Locale } from '@almodeer/i18n';
import type { ReportPaper } from '@almodeer/domain';
import type { ContentBlock, ListBlock, ReportContent } from './content';
import { titleIn } from './frozen';
import { layoutReport, reportTitle } from './layout';
import { factsOnPaper } from './onPaper';
import { clientSample, sponsorSample } from './paperSample';
import { changedSince } from './since';

const plain = (s: string | null) => s?.replace(/[\u2066-\u2069\u200e\u200f\u2060]/g, '').replaceAll('\u00a0', ' ') ?? null;
const paper = (content: ReportContent, locale: Locale = 'en'): ReportPaper => factsOnPaper(content, layoutReport(content, { locale, title: titleIn(content, reportTitle('en', content.reportKind, content.date, null), locale) }));
const facts = (was: ReportPaper, now: ReportPaper, then = now, years: string[] = []) => changedSince(was, now, then, years).map(({ how, name, was: w, now: n }) => [how, plain(name), plain(w), plain(n)]);
const list = (blocks: ContentBlock[], key: ContentBlock['key']) => blocks.find((b) => b.key === key) as ListBlock;

describe('what has changed since a report was approved', () => {
  it('is nothing while the facts are the same, whatever anybody wrote and whatever day it is', () => {
    const was = paper({ ...clientSample(), words: {} });
    expect(facts(was, paper(clientSample()))).toEqual([]);
    expect(facts(was, paper({ ...clientSample(), composedOn: '2027-03-12' }))).toEqual([]);
  });

  it('names the milestone whose contract date is another one, with both days, in each language', () => {
    const moved = clientSample((s, blocks) => {
      for (const key of Object.keys(s.figures)) if (key.endsWith('.m3.due')) s.figures[key]!.value = '2027-05-06';
      return blocks;
    });
    expect(facts(paper(clientSample()), paper(moved))).toEqual([['changed', 'Integration complete', '30 April', '6 May']]);
    expect(facts(paper(clientSample(), 'ar'), paper(moved, 'ar'))).toEqual([['changed', 'Integration complete', '30 أبريل', '6 مايو']]);
  });

  it('says what became of a piece of work, and where the paper said nothing of it', () => {
    const done = clientSample((s, blocks) => {
      const row = list(blocks, 'milestones').rows.find((r) => r.id === 'm3')!;
      row.tags = ['done'];
      row.figures.done = s.fig('milestones.m3.done', 'date', '2027-03-11', { measure: 'task', taskId: 'm3' });
      return blocks;
    });
    expect(facts(paper(clientSample()), paper(done))).toEqual([['changed', 'Integration complete', null, 'Done 11 March']]);
  });

  it('names what would stand on it now and what no longer would, and not what only the days bring in or take out', () => {
    const without = clientSample((_s, blocks) => {
      list(blocks, 'risks').rows = [];
      return blocks;
    });
    const risk = 'Scope disputes because Annex A is missing';
    expect(facts(paper(clientSample()), paper(without))).toEqual([['gone', risk, null, null]]);
    expect(facts(paper(without), paper(clientSample()))).toEqual([['new', risk, null, '15 March']]);
    // The same facts on the day it was made say otherwise: it is the days that moved.
    expect(facts(paper(clientSample()), paper(without), paper(clientSample()))).toEqual([]);
    expect(facts(paper(without), paper(clientSample()), paper(without))).toEqual([]);
  });

  it('takes a duty that repeats by its days, so the date that still stands is no change', () => {
    const duty = (days: string[]) =>
      paper(
        clientSample((s, blocks) => {
          list(blocks, 'we_owe').rows.push(...days.map((on) => s.row(`we_owe_${on}`, 'd9', 'Send the minutes', { due: on }, { source: 'Clause 6.3' })));
          return blocks;
        }),
      );
    expect(facts(duty(['2027-03-20', '2027-04-20']), duty(['2027-04-20', '2027-05-20']))).toEqual([['changed', 'Send the minutes', '20 March', '20 May']]);
    expect(facts(duty(['2027-03-20']), duty(['2027-03-20', '2027-04-20']), duty(['2027-03-20', '2027-04-20']))).toEqual([['new', 'Send the minutes', null, '20 April, Clause 6.3']]);
  });

  it('reads the status, the finish and the cost of the sponsor’s page, and its open issues', () => {
    const now = sponsorSample((s, blocks) => {
      s.figures['status.word']!.value = 'off_track';
      s.figures['status.since']!.value = '2027-03-09';
      s.figures['budget.spent']!.value = '41000000';
      list(blocks, 'issues').rows = [];
      return blocks;
    });
    expect(facts(paper(sponsorSample()), paper(now))).toEqual([
      ['changed', 'Status', 'At risk since 8 March', 'Off track since 9 March'],
      ['changed', 'Cost', null, null],
      ['gone', 'The booking flow needs a further design round with the clinicians', null, null],
    ]);
  });

  it('takes no day for another one because the year has turned', () => {
    const later = { ...clientSample(), composedOn: '2028-01-02' };
    expect(facts(paper(clientSample()), paper(later)).length).toBeGreaterThan(0);
    expect(facts(paper(clientSample()), paper(later), paper(later), ['2027', '2028'])).toEqual([]);
  });
});
