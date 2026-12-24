/** What the demo's server said of the portal's plans on 10 March 2027, on each step of their way: written by hand for the demo, checked, answered, approved, and started again in Arabic. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { messages } from '@almodeer/i18n';
import captured from '../answers/plans.json';
import type { Answers } from '../served';
import { portal } from './documents';
import { around as people } from './outgoing';

export type List = Extract<AppRouterOutputs['plans']['list'], { visible: true }>;
export type Item = List['plans'][number];
export type Get = AppRouterOutputs['plans']['get'];
export type Kickoff = Extract<AppRouterOutputs['kickoff']['state'], { visible: true }>;
type Covers = AppRouterOutputs['shelf']['covers'];

/** `0`: nothing was read. `1`: the facts are confirmed. `2`: three are written. `3`: each was checked. `4`: the charter is answered. `5`: it is approved. `7`: the registers have their own. `8`, `9`: a second version, then in Arabic. */
type Step = '0' | '1' | 'running' | '2' | '3' | '4' | '5' | '7' | '8' | '9' | 'omar' | 'yousef' | 'hana';
const all = captured as unknown as { lists: Record<Step, List> & { salma: { visible: false } }; gets: Record<string, Get>; kickoff: Record<'0' | '1' | '5' | '7' | 'hana', Kickoff>; covers: Record<'layla' | 'yousef' | 'omar', Covers> };

export const { lists, kickoff, covers } = all;
/** "3:charter", as it was on that step. */
export const plan = (at: string): Get => all.gets[at]!;

/** A plan's first page, from its own words. */
export function coverOf({ kind, version }: Get): Covers['covers'] {
  if (!version) return {};
  const { language, sections } = version.content;
  const m = messages(language);
  const names = m.planSections[kind] as Record<string, { title: string }>;
  const lines = Object.entries(sections).flatMap(([key, s]) => {
    const texts = s.block === 'text' ? [s.text] : s.block === 'list' ? s.items.map((i) => i.text) : s.block === 'table' ? s.rows.map((r) => Object.values(r.cells).filter(Boolean).slice(0, 2).join(', ')) : s.rows.map((r) => r.activity);
    return texts.length ? [{ as: 'heading' as const, text: names[key]!.title }, ...texts.slice(0, 5).map((text) => ({ as: 'text' as const, text }))] : [];
  });
  return { [version.id]: { language, head: { from: 'Sarab Systems', kind: m.archive.coverKinds.plan }, lines: [{ as: 'title' as const, text: m.planKinds[kind] }, ...lines].slice(0, 11) } };
}

export const around: Answers = { ...portal, 'projects.people': people['projects.people'] };
/** The page of all of them on one step. */
export const step = (at: Step, { of = [], kick = '5', over = {} }: { of?: string[]; kick?: keyof typeof kickoff; over?: Answers } = {}): Answers => ({
  ...around,
  'plans.list': lists[at],
  'kickoff.state': kickoff[kick],
  'shelf.covers': { today: '2027-03-10', covers: { ...covers.layla.covers, ...Object.assign({}, ...of.map((k) => coverOf(plan(k)))) } },
  ...over,
});
