/**
 * The first words of each record on the Documents page (docs/ui/pages/paper.md section 8), on Qamar lab results
 * app as its fixture plays it: what a file, a plan and a sent document open with, and that nobody reads a word
 * of a record they may not open.
 */
import { paperCover } from '@almodeer/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { code } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
beforeAll(async () => {
  p = await playedQamarLab();
}, 180_000);
afterAll(async () => p?.close());

type Who = Parameters<PlayedQlr['api']>[0];
const covers = async (who: Who) => (await p.api(who).shelf.covers.query({ projectId: p.qlr.project })).covers;
const items = async (who: Who) => (await p.api(who).archive.items.query({ projectId: p.qlr.project })).items;

describe('the first words of what is on the shelf', () => {
  it('gives a request its number and its sum, a change its words, and a file its opening clauses', async () => {
    const [all, held] = [await covers('hana'), await items('hana')];
    const of = (title: string) => all[held.find((i) => (i.title || i.subKind) === title)!.id]!;
    expect(of('The agreement was signed.').lines).toEqual([
      { as: 'title', text: 'Payment request 1' },
      { as: 'note', text: '15 March 2026' },
      { as: 'large', text: expect.stringMatching(/360,000/) as string },
      { as: 'text', text: 'The agreement was signed.' },
    ]);
    expect(of('The agreement was signed.').sum).toEqual({ minor: '36000000', digits: 2, currency: 'SAR' });
    expect(of('Change request 2').lines.slice(0, 3)).toEqual([
      { as: 'title', text: 'CR-2' },
      { as: 'note', text: '22 October 2026' },
      { as: 'lead', text: 'Add a results history screen.' },
    ]);
    expect(of('Change request 2')).toMatchObject({ head: { from: 'Sarab Systems', kind: 'Change request' }, about: 'Add a results history screen.' });
    const agreement = of('Qamar lab results app agreement');
    expect(agreement).toMatchObject({ language: 'en', head: null });
    expect(agreement.lines.some((l) => l.text.startsWith('1.1  This Agreement is made between'))).toBe(true);
    expect(of('charter').lines[0]).toEqual({ as: 'title', text: 'Charter' });
  });

  it('leaves out what has a picture of its first page, and what only a task holds', async () => {
    const [all, held] = [await covers('hana'), await items('hana')];
    for (const i of held) if (i.hasThumbnail || i.type === 'task_file') expect(all[i.id], i.title).toBeUndefined();
    expect(Object.values(all).every((c) => c.lines.length > 0 && c.lines.length <= 11)).toBe(true);
  });

  it('gives each reader the words of what they may open, and nothing of the rest', async () => {
    for (const who of ['hana', 'yousef', 'omar', 'salma', 'noura', 'maha'] as const) {
      const open = new Set((await items(who)).filter((i) => i.access === 'content').map((i) => i.id));
      expect(Object.keys(await covers(who)).every((id) => open.has(id)), who).toBe(true);
    }
    // Salma reads what was sent to her side and no plan; an owner with no role on the project reads titles only.
    const plans = (await items('hana')).filter((i) => i.type === 'plan').map((i) => i.id);
    const hers = await covers('salma');
    expect(plans.some((id) => id in hers)).toBe(false);
    expect(await covers('noura')).toEqual({});
    expect(await p.api('lina').shelf.covers.query({ projectId: p.qlr.project }).then((s) => s.covers, code)).toEqual({});
  });

  it('draws a report as its own first page: what its paper says first, in the paper’s words', async () => {
    const [all, held] = [await covers('hana'), await items('hana')];
    const report = held.find((i) => i.subKind === 'report')!;
    const { papers } = await p.api('hana').reports.get.query({ projectId: p.qlr.project, id: report.id, locale: 'en' });
    const paper = papers.find((x) => x.language === all[report.id]!.language)!;
    const { lines } = all[report.id]!;
    expect(lines.slice(0, 2)).toEqual([{ as: 'title', text: paper.title }, { as: 'note', text: paper.period }]);
    // As many of them as a cover holds, a long one cut at its end.
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.map((l) => [l.as, l.text.slice(0, 60)])).toEqual(paperCover(paper).slice(0, 11).map((l) => [l.as, l.text.trim().slice(0, 60)]));
  });

  it('opens a closure pack written in both languages with its English', async () => {
    const { id } = await p.api('hana').closurePack.prepare.mutate({ projectId: p.qlr.project, partyId: p.qlr.partyClient });
    expect((await p.api('hana').closurePack.get.query({ projectId: p.qlr.project, id })).language).toBe('both');
    const pack = (await covers('hana'))[id]!;
    expect(pack).toMatchObject({ language: 'en', head: { kind: 'Closure pack' } });
    expect(pack.lines[0]).toEqual({ as: 'title', text: 'Handover and acceptance' });
  });
});
