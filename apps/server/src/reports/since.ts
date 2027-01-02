/**
 * What has changed since a report was approved (docs/reports-and-sponsor.md section 12.5): its paper beside the one that today's
 * facts would make, for the managers, before it is given to anybody. Each fact is named with what the paper says of it and how it
 * is now. Only the project's facts count: neither the report's own day nor what comes into its lists as the days pass, and none of
 * the words that Deputy or a manager wrote.
 */
import { TRPCError } from '@trpc/server';
import type { Locale } from '@almodeer/i18n';
import type { PaperRow, PaperWords, ReportPaper } from '@almodeer/domain';
import type { Tx } from '@almodeer/db';
import { inputKey } from '../living/actions';
import { composedDay, languagesOf, type ReportContent } from './content';
import { titleIn } from './frozen';
import { layoutReport } from './layout';
import { factsOnPaper, papersOf } from './onPaper';
import { loadSources } from './sources';
import { composedOver, customIdsOf, endsOn, keepingEdits, readFigures, type ReportRow } from './store';

/** One fact that is not what the paper says any more. `was` and `now` are null where there is nothing to say in a few words. */
export interface ChangedFact {
  id: string;
  /** `new`: the paper would hold it now. `gone`: it wouldn't. */
  how: 'changed' | 'new' | 'gone';
  name: string;
  was: string | null;
  now: string | null;
}

/** What a paper says of one thing: its name, what is said beside it in the order it is read, and all that is said under it. */
interface Said {
  id: string;
  name: string;
  beside: readonly (string | null)[];
  under: string;
}

const text = (w: PaperWords | null) => w?.text.replace(/\n/g, ' ') || null;
const ofRow = (key: string, r: PaperRow): Said => ({ id: `${key}:${r.id ?? r.name}`, name: r.name, beside: [text(r.day), text(r.state), text(r.end)], under: text(r.note) ?? '' });

/** Everything that a paper gives as a fact. A list's own remainder isn't one: it counts what is due after a day that moves on. */
function factsOf(paper: ReportPaper): Said[] {
  return paper.parts.flatMap((part): Said[] => {
    const key = part.kind === 'dates' ? 'dates' : part.blocks[0]!;
    switch (part.kind) {
      case 'dates':
      case 'rows':
        return part.rows.map((r) => ofRow(key, r));
      case 'facts':
        return part.facts.map((f) => ({ id: `${f.from}:${f.label}`, name: f.label, beside: [text(f.value)], under: text(f.note) ?? '' }));
      case 'pieces': {
        const lines = part.pieces.flatMap((p) => (p.kind === 'line' && p.id ? [{ id: `${key}:${p.id}`, name: p.lead || p.words.text, beside: [], under: p.words.text }] : []));
        const rest = part.pieces.filter((p) => !(p.kind === 'line' && p.id));
        return [...lines, ...(rest.length ? [{ id: key, name: part.heading, beside: [], under: JSON.stringify(rest) }] : [])];
      }
    }
  });
}

/** Longer than this it is no answer to "what does it say now?", and the paper itself says it better. */
const SHORT = 90;

/**
 * What the paper says that is no longer so. `now` is the paper that today's facts make, and `then` the one that the same facts
 * would have made on the day it was composed: what only the days since brought in or took out is in one of the two alone.
 */
export function changedSince(was: ReportPaper, now: ReportPaper, then: ReportPaper, years: readonly string[] = []): ChangedFact[] {
  // A paper leaves out the year it is made in, so over a New Year the same day would read as another one.
  const plain = (words: string | null) => (words === null ? null : years.reduce((w, y) => w.replaceAll(new RegExp(`\\s${y}(?!\\d)`, 'gu'), ''), words));
  const same = (a: string | null, b: string | null) => plain(a) === plain(b);
  const equal = (a: Said, b: Said) => same(a.name, b.name) && same(a.under, b.under) && a.beside.every((w, i) => same(w, b.beside[i] ?? null));
  const comma = was.language === 'ar' ? '، ' : ', ';
  const short = (words: string) => (words && words.length <= SHORT ? words : null);
  const left = factsOf(now);
  const take = (of: (f: Said) => boolean): Said | null => {
    const at = left.findIndex(of);
    return at < 0 ? null : left.splice(at, 1)[0]!;
  };
  const before = factsOf(was);
  const again = factsOf(then).map((f) => f.id);
  // A duty that repeats has a row for each of its days: those that still say the same are matched first.
  const matched = before.map((f) => take((n) => n.id === f.id && equal(n, f)));
  const changed = before.flatMap((f, i): ChangedFact[] => {
    if (matched[i]) return [];
    const n = take((x) => x.id === f.id);
    if (!n) return again.includes(f.id) ? [] : [{ id: f.id, how: 'gone', name: f.name, was: null, now: null }];
    const differ = f.beside.flatMap((w, k) => (same(w, n.beside[k] ?? null) ? [] : [k]));
    const say = (of: Said) => short(differ.flatMap((k) => of.beside[k] ?? []).join(comma));
    if (differ.length) return [{ id: f.id, how: 'changed', name: n.name, was: say(f), now: say(n) }];
    if (!same(f.name, n.name)) return [{ id: f.id, how: 'changed', name: f.name, was: null, now: short(n.name) }];
    return [{ id: f.id, how: 'changed', name: n.name, was: null, now: null }];
  });
  return [...changed, ...left.filter((n) => again.includes(n.id)).map((n): ChangedFact => ({ id: n.id, how: 'new', name: n.name, was: null, now: short(n.beside.filter(Boolean).join(comma)) }))];
}

/**
 * What has changed since a report was approved, in the reader's language, with the mark of exactly these changes, so that somebody
 * who keeps what the paper says is asked again only when another one comes. Null for a report approved before its paper was kept
 * with it: what the app has learned to say since is no change of the project's.
 */
export async function readSince(tx: Tx, userId: string, pinnedToday: string | undefined, report: ReportRow, locale: Locale): Promise<{ facts: ChangedFact[]; mark: string } | null> {
  if (!(report.stored as { paper?: unknown }).paper) return null;
  const c: ReportContent = { ...report.content, words: {} };
  const sources = await loadSources(tx, report.project_id, userId, pinnedToday, null, customIdsOf(c));
  if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const figures = await readFigures(tx, report.id);
  const over = (as: typeof sources, period: ReportContent['period']): ReportContent => {
    const { content, specs } = composedOver(as, { ...report, content: { ...c, period } });
    return { ...content, figures: keepingEdits(figures, specs) };
  };
  // Brought up to date it would tell of the days since as well, so what was done in them is done, and not gone from the paper.
  const { to } = endsOn(report, sources.today);
  const [now, then] = [over(sources, to > c.period.to ? { ...c.period, to } : c.period), over({ ...sources, today: composedDay(c) }, c.period)];
  const years = [...new Set([composedDay(c), sources.today].map((d) => d.slice(0, 4)))];
  const as = (language: Locale) => {
    const laid = (of: ReportContent) => layoutReport(of, { locale: language, title: titleIn(of, report.title, language) });
    const paper = (of: ReportContent) => factsOnPaper(of, laid(of));
    const all = changedSince(paper(c), paper(now), paper(then), years.length > 1 ? years : []);
    if (c.reportKind !== 'sponsor_summary') return all;
    // On a page that must be one some rows gave way, and the paper says nothing of them.
    const drawn = (of: ReportContent) => new Set(factsOf(papersOf(of, [laid(of)])[language]!).map((f) => f.id));
    const [before, after] = [drawn(c), drawn(now)];
    return all.filter((f) => !/^(dates|risks):/.test(f.id) || (f.how === 'new' ? after : before).has(f.id));
  };
  const facts = as(locale);
  const own = languagesOf(c.language)[0]!;
  return { facts, mark: inputKey(own === locale ? facts : as(own)) };
}
