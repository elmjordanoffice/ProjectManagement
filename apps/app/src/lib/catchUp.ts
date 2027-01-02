/**
 * Brings what stands on screen up to what changed elsewhere (`state/Live.tsx` hears of it). The server says that a project changed
 * and never what, so the questions of that project that a page on screen has asked are asked again, and no others: what nobody
 * looks at is only marked, and is asked when it is next opened.
 *
 * It goes gently. What changes together is read together. Nothing is read while the person types, scrolls or presses, up to a few
 * seconds. Each reading is followed by a rest that grows with the time it took, so the slower the server the less it is asked. An
 * answer that was asked for after the word came is not asked for twice. What can wait does, and is read once for everything that
 * came meanwhile: the words that somebody is writing, except on the pages that show such words, and for a few seconds only what the
 * page has read by itself since the person's own change, since the word may as well be of what they did in their other tab.
 */
import type { Query, QueryClient } from '@tanstack/react-query';
import { pathOf, projectOf } from './asks';
import { askingAgain } from './trpc';

/** What the server said of a change (apps/server/src/live/updates.ts). */
export interface Change {
  /** Null for something of the organisation's own, which any page may show. */
  project: string | null;
  words?: true;
  mine?: true;
  /** Something was said in the project's conversation. */
  talk?: true;
}

/** What changes together comes within this. */
const SETTLES_MS = 150;
/** What can wait waits this long. */
const LATER_MS = 30_000;
/** The page on which somebody changed something reads by itself what it knows to be another now, and is left this long to begin. */
const OWN_MS = 500;
/** What it has read by itself is read once more after this: the change may be another one, made by the same person in their other tab or on their phone. */
const ELSEWHERE_MS = 3_000;
/** A hand that never rests is waited for no longer than this. */
const HAND_MOST_MS = 4_000;
/**
 * After a reading it rests this long at least, and as many times as long as the reading took, up to the most: with many people on
 * one project most of that time is the server's queue, which already spares it, and nobody's page should stand still for long.
 */
const REST_MS = 2_000;
const REST_TIMES = 4;
const REST_MOST_MS = 10_000;

/** What of a project a change is of. */
type Part = 'all' | 'papers' | 'talk';
const PARTS: Readonly<Record<Exclude<Part, 'all'>, ReadonlySet<string>>> = {
  /** The pages that show what somebody is still writing. */
  papers: new Set(['plans', 'kickoff', 'reports', 'outgoing', 'payments', 'closurePack', 'whatIf', 'customReports']),
  /** What is shown of a conversation beside its own page. */
  talk: new Set(['conversation', 'conversationRecords']),
};
/**
 * Never asked again for a change elsewhere: what the person searches for and is choosing from, what is one person's own, the
 * conversation's page, which is joined to (conversation/data.ts), and links that are only good for a while, which another one of
 * would draw every picture anew.
 */
const LEFT: ReadonlySet<string> = new Set(['search', 'ask', 'privateReview', 'conversation.page', 'conversation.recordable', 'lessons.forRisk', 'archive.thumbnails']);

/** Whether a question's answer may be another one after the change. One that names no project may be about any. */
export function concerns(query: Query, { project, part }: Pick<News, 'project' | 'part'>): boolean {
  const path = pathOf(query);
  if (!path || LEFT.has(path[0]!) || LEFT.has(path.join('.'))) return false;
  if (part !== 'all' && !PARTS[part].has(path[0]!)) return false;
  // Whose account it is isn't a project's to change.
  if (project !== null && path[0] === 'me') return false;
  const own = projectOf(query);
  return project === null || own === null || own === project;
}

interface News extends Pick<Change, 'project'> {
  part: Part;
  /** Of what this tab changed: for what its page hasn't read again by itself. */
  own?: true;
  /** What was asked for after this is the newest there is. */
  heardAt: number;
  due: number;
}

export interface Around {
  qc: QueryClient;
  /** Once the person's own changes on their way have landed, or soon enough. */
  landed: () => Promise<void>;
  /** For how long still the person's hand is on the page; 0 once it is at rest. */
  hand: () => number;
  /** Whether the page is in sight. Out of it, nothing is asked. */
  seen: () => boolean;
  /** When what this tab changed a moment ago had its answer, which is now for what is still on its way; null where it changed nothing. */
  changedHere: () => number | null;
  /** Runs a reading so that what is under the person's hand stays there. */
  steadily: (read: () => Promise<void>) => Promise<void>;
}

export class CatchUp {
  private readonly news = new Map<string, News>();
  /** When each question was last asked. */
  private readonly askedAt = new WeakMap<Query, number>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private restsUntil = 0;
  private reading = false;
  private held = false;
  private readonly stopWatching: () => void;

  constructor(private readonly around: Around) {
    this.stopWatching = around.qc.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'fetch') this.askedAt.set(event.query, Date.now());
    });
  }

  /** Something changed. `quiet`: and nothing since, for so many milliseconds. */
  hear({ project, words, mine, talk }: Change, quiet = 0): void {
    const heardAt = Date.now() - quiet;
    const [soon, later] = [Date.now() + SETTLES_MS, Date.now() + LATER_MS];
    const tell = (part: Part, due: number) => this.add({ project, part, heardAt, due });
    const here = mine ? this.around.changedHere() : null;
    if (talk) tell('talk', soon);
    else if (here !== null) {
      // What was asked since the answer holds the change. What the page didn't think of would stand there as it was.
      if (!words) this.add({ project, part: 'all', own: true, heardAt: Math.min(heardAt, here), due: Date.now() + OWN_MS });
      tell('all', words ? later : Date.now() + ELSEWHERE_MS);
    } else if (words) {
      tell('papers', soon);
      tell('all', later);
    } else tell('all', soon);
    this.plan();
  }

  /** The page came back into sight, where what was heard meanwhile is read. */
  seen(): void {
    this.plan();
  }

  /** Waits with reading while it is asked what the person may still open. */
  hold(on: boolean): void {
    this.held = on;
    this.plan();
  }

  stop(): void {
    this.stopWatching();
    if (this.timer) clearTimeout(this.timer);
    this.news.clear();
    this.held = true;
  }

  private before(query: Query, at: number): boolean {
    return (this.askedAt.get(query) ?? 0) < at;
  }

  private add(news: News): void {
    // Whoever opens what isn't on screen now finds it asked again.
    this.around.qc.getQueryCache().findAll({ predicate: (q) => concerns(q, news) && this.before(q, news.heardAt) }).forEach((q) => q.invalidate());
    const name = `${news.project} ${news.part}${news.own ? ' own' : ''}`;
    const was = this.news.get(name);
    this.news.set(name, was ? { ...was, heardAt: Math.max(was.heardAt, news.heardAt), due: Math.min(was.due, news.due) } : news);
  }

  /** What is read next, once it is due, the last reading has been rested from and the hand is still. */
  private plan(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.reading || this.held || !this.news.size || !this.around.seen()) return;
    const due = Math.max(this.restsUntil, Math.min(...[...this.news.values()].map((n) => n.due)));
    const wait = due - Date.now();
    const hand = wait > 0 || -wait > HAND_MOST_MS ? 0 : this.around.hand();
    if (wait <= 0 && hand <= 0) return void this.read();
    this.timer = setTimeout(() => this.plan(), Math.max(wait, hand));
  }

  private async read(): Promise<void> {
    this.reading = true;
    await this.around.landed();
    if (this.held) return void (this.reading = false);
    const { qc } = this.around;
    const now = Date.now();
    const due = [...this.news].filter(([, n]) => n.due <= now);
    const wants = (query: Query) => query.isActive() && due.some(([, n]) => concerns(query, n) && this.before(query, n.heardAt));
    // The first answer to a question is let come. It may have been read before the change, so the question is asked once more after it.
    const coming = (query: Query) => query.state.data === undefined && query.state.fetchStatus === 'fetching';
    let more = false;
    qc.getQueryCache().findAll().forEach((q) => (more ||= wants(q) && coming(q)));
    if (!more) due.forEach(([name]) => this.news.delete(name));
    await this.around.steadily(() => askingAgain(() => qc.refetchQueries({ type: 'active', predicate: (q) => wants(q) && !coming(q) })));
    const took = Date.now() - now;
    this.restsUntil = Date.now() + Math.min(REST_MOST_MS, Math.max(REST_MS, took * REST_TIMES));
    this.reading = false;
    this.plan();
  }
}
