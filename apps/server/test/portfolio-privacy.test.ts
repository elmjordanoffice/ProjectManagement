/**
 * The portfolio's privacy (docs/closure-and-portfolio.md sections 6.4, 6.5 and 9; gate items 27, 29
 * and 31), on the demo on Wednesday 10 March 2027. Commitments are counted by their dates only: three
 * of the Qamar patient portal's check-ins lowered to "Will miss" move no figure, and leave what the
 * figures are worked out from unchanged, so nothing is worked out again. Nothing is keyed by person: no
 * response of `portfolio.*` and nothing in the export holds a person's name, an entry's title or an
 * amount of money, except "Project manager: {name}" on a project's own page.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readPdf, readXlsx } from '@almodeer/documents';
import { playedPortfolio, type PlayedPortfolio } from './portfolio-setup';

let p: PlayedPortfolio;

beforeAll(async () => {
  p = await playedPortfolio();
}, 600_000);

afterAll(async () => {
  await p?.close();
});

const json = (x: unknown) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? String(v) : v));

/** Every person's and account's name in the organisation, and every title written in its records. */
async function namesAndTitles(): Promise<{ names: string[]; titles: string[] }> {
  const names = (
    await p.owner.query<{ name: string }>(
      `select distinct name from (select pe.name from person pe join project pr on pr.id = pe.project_id where pr.org_id = (select org_id from project where id = $1)
                                  union select u.name from app_user u join membership m on m.user_id = u.id where m.org_id = (select org_id from project where id = $1)) n`,
      [p.ids.qpp],
    )
  ).rows.map((r) => r.name);
  const titles = (
    await p.owner.query<{ t: string }>(
      `select title as t from register_entry where project_id = any($1) union select question from decision where project_id = any($1)
       union select name from plan_task where project_id = any($1) and name not in (select name from project)`,
      [[p.ids.qpp, p.ids.wgr, p.ids.qlr]],
    )
  ).rows.map((r) => r.t);
  return { names, titles };
}

/** A key that would hold, order or group something by person: a person, an owner, an assignee, an account, a manager. */
const PERSON_KEY = /person|people|owner|assignee|^(user|userId|manager|managerId|by|byPerson|who)$/i;

/** The keys an object holds, at any depth. */
const keysOf = (x: unknown): string[] =>
  x && typeof x === 'object' ? Object.entries(x as Record<string, unknown>).flatMap(([k, v]) => [k, ...keysOf(v)]) : [];

describe('commitments by their dates only (gate item 27)', () => {
  it('three of QPP’s check-ins lowered to “Will miss” move no portfolio figure, and work nothing out again', async () => {
    const before = await p.api('noura').portfolio.project.query({ projectId: p.ids.qpp });
    const keptBefore = (await p.owner.query('select evidence_key, worked_out_at from portfolio_figures where project_id = $1', [p.ids.qpp])).rows[0];
    // Layla records, as told, what owners without an account said: three open commitments of Dana, Tariq and Sami.
    const list = await p.api('layla').commitments.list.query({ projectId: p.ids.qpp });
    const unaccounted = new Set(list.people.filter((pe) => !pe.hasAccount && ['Dana Yassin', 'Tariq Habib', 'Sami Odeh'].includes(pe.name)).map((pe) => pe.id));
    const lowered = list.commitments.filter((c) => !c.kept && c.owners.some((o) => unaccounted.has(o.personId)) && c.owners.every((o) => o.confidence !== 'will_miss')).slice(0, 3);
    expect(lowered).toHaveLength(3);
    for (const c of lowered) {
      const owner = c.owners.find((o) => unaccounted.has(o.personId))!;
      await p.api('layla').commitments.checkIn.mutate({ projectId: p.ids.qpp, taskId: c.taskId, personId: owner.personId, confidence: 'will_miss' });
    }
    const managers = await p.api('layla').commitments.list.query({ projectId: p.ids.qpp });
    expect(lowered.every((c) => managers.commitments.find((x) => x.taskId === c.taskId)!.reasons.includes('will_miss'))).toBe(true);
    const after = await p.api('noura').portfolio.project.query({ projectId: p.ids.qpp });
    expect(json(after.row.counts)).toBe(json(before.row.counts));
    expect(json(after.budget)).toBe(json(before.budget));
    expect([after.row.likely, after.row.contract]).toEqual([before.row.likely, before.row.contract]);
    // At the data layer: what the figures are worked out from holds no check-in, so its fingerprint is the same and the row was not written.
    const keptAfter = (await p.owner.query('select evidence_key, worked_out_at from portfolio_figures where project_id = $1', [p.ids.qpp])).rows[0];
    expect(keptAfter).toEqual(keptBefore);
  });
});

describe('nothing by person (gate items 29 and 31)', () => {
  it('no response of portfolio.list, with any filter, holds a person’s name, an entry’s title or a key about a person', async () => {
    const { names, titles } = await namesAndTitles();
    expect(names).toEqual(expect.arrayContaining(['Layla Haddad', 'Hana Aziz', 'Omar Saleh', 'Dana Yassin', 'Noura Al-Faisal']));
    const api = p.api('noura');
    for (const input of [undefined, { stage: 'closing' as const }, { status: 'at_risk' as const }, { client: 'Qamar Health Cluster' }, { approach: 'mixed' as const }]) {
      const text = json(await api.portfolio.list.query(input));
      expect([input, names.filter((n) => text.includes(n))]).toEqual([input, []]);
      expect([input, titles.filter((t) => text.includes(t))]).toEqual([input, []]);
    }
    const keys = new Set(keysOf(await api.portfolio.list.query()));
    expect([...keys].filter((k) => PERSON_KEY.test(k))).toEqual([]);
  });

  it('a project’s page names the project manager once, as who to ask, and no one else; holds no title and keys nothing by person', async () => {
    const { names, titles } = await namesAndTitles();
    for (const [id, manager] of [
      [p.ids.qpp, 'Layla Haddad'],
      [p.ids.wgr, 'Layla Haddad'],
      [p.ids.qlr, 'Hana Aziz'],
    ] as const) {
      const page = await p.api('faris').portfolio.project.query({ projectId: id });
      expect(page.manager).toBe(manager);
      const { manager: _named, ...rest } = page;
      const text = json(rest);
      expect([id, names.filter((n) => text.includes(n))]).toEqual([id, []]);
      expect([id, titles.filter((t) => text.includes(t))]).toEqual([id, []]);
      expect([...new Set(keysOf(rest))].filter((k) => PERSON_KEY.test(k))).toEqual([]);
    }
  });

  it('the export, in Excel and PDF, in English and Arabic, holds no person’s name, no entry’s title and no amount of money', async () => {
    const { names, titles } = await namesAndTitles();
    const money = [/SAR/, /ريال/, /406,500/, /40650000/, /3,908,653/, /374,400/];
    for (const format of ['xlsx', 'pdf'] as const) {
      for (const language of ['en', 'ar'] as const) {
        const { url } = await p.api('maha').portfolio.exportLink.mutate({ format, language });
        const bytes = new Uint8Array(await (await p.built.app.fetch(new Request(`http://localhost:8787${url}`))).arrayBuffer());
        let text: string;
        if (format === 'xlsx') {
          const read = readXlsx(bytes);
          if (!read.ok) throw new Error('unreadable');
          text = read.sheets.flatMap((s) => s.rows.flatMap((r) => r.map((c) => (c.value === null ? '' : typeof c.value === 'object' ? c.value.date : String(c.value))))).join('\n');
        } else {
          const read = await readPdf(bytes);
          if (!('paragraphs' in read)) throw new Error('unreadable');
          text = read.paragraphs.map((x) => x.text).join('\n');
        }
        expect(text).toMatch(language === 'en' ? /Internal/ : /داخلي/);
        expect([format, language, names.filter((n) => text.includes(n))]).toEqual([format, language, []]);
        expect([format, language, titles.filter((t) => text.includes(t))]).toEqual([format, language, []]);
        expect([format, language, money.filter((m) => m.test(text)).map(String)]).toEqual([format, language, []]);
      }
    }
  });
});
