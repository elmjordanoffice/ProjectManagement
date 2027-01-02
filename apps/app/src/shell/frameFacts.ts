/**
 * What the frame round every page shows (docs/ui/house-style.md section 11), worked out from where the person is and what they
 * hold. Kept free of icons and components so it can be checked on its own; `useFrameFacts` reads what goes in.
 */
import type { StoneState } from '@almodeer/charts';
import { goLiveLands, withOff, type DayOff, type Finish, type ProjectStatus } from '@almodeer/domain';
import type { GoLiveProps } from '../drawings/slip/contract';
import type { Around, FrameFacts } from '../kit/frame/contract';
import { inKnowledge, KNOWLEDGE_HOME } from '../knowledge/place';
import { orgPageOf } from '../organisation/pages';
import { heldIn, inOrganisation, isLanding, PAGE_HREF, PORTFOLIO, sectionFor, spaceHomeOf, spaceOf } from './navOrder';

type Here = FrameFacts['here'];

/** The space and the page of an address, whether or not the frame lists that page. */
function placeOf(pathname: string): Here {
  if (inKnowledge(pathname)) return pathname === KNOWLEDGE_HOME ? { space: 'knowledge' } : { space: 'knowledge', inside: true };
  if (inOrganisation(pathname)) {
    if (pathname === PORTFOLIO) return { space: 'projects' };
    if (pathname.startsWith(`${PORTFOLIO}/`)) return { space: 'projects', page: pathname.slice(PORTFOLIO.length + 1) };
    const page = orgPageOf(pathname);
    return page ? { space: 'organisation', page } : { space: 'organisation' };
  }
  const home = spaceHomeOf(pathname);
  if (home) return { space: home };
  const section = sectionFor(pathname);
  if (!section) return { space: null };
  const space = spaceOf(section);
  return space === 'today' ? within({ space }, !isLanding(pathname)) : within({ space, page: section }, pathname !== PAGE_HREF[section]);
}

const within = (here: Here, inside: boolean): Here => (inside ? { ...here, inside } : here);

/**
 * Where a person is in the frame. A page without a line of its own is inside the page whose line it stands under, whether it is a
 * view of that page or opened from its head: it has an address of its own, and the line leads to another. What stands nowhere is
 * inside its space, so that something always says where they are.
 */
export function hereOf(pathname: string, spaces: readonly { id: string; pages: readonly { id: string }[] }[]): Here {
  const here = placeOf(pathname);
  if (here.page === undefined) return here;
  const lines = (spaces.find((s) => s.id === here.space)?.pages ?? []).map(({ id }) => id);
  if (lines.includes(here.page)) return here;
  const section = sectionFor(pathname);
  const held = section && heldIn(section, lines);
  return held ? { space: here.space, page: held.in, inside: true } : { space: here.space, inside: true };
}

/**
 * Which spaces the frame offers: the organisation's in its own area, and otherwise the project's. With no project there is
 * nothing to plan or run yet, so whoever has the organisation's pages is offered those.
 */
export function spacesOf<S>({ inOrganisation, loading, none, organisation, own }: { inOrganisation: boolean; loading: boolean; none: boolean; organisation: readonly S[]; own: readonly S[] }): readonly S[] {
  if (inOrganisation) return organisation;
  if (loading) return [];
  return none && organisation.length ? organisation : own;
}

export interface AroundFacts {
  /** The person's projects are still being read. */
  loading: boolean;
  inOrganisation: boolean;
  /** Today is every project's. */
  allShown: boolean;
  /** How many projects that is. */
  held: number;
  project: { name: string; initials: string } | null;
  goLive: GoLiveProps | null;
  /** Those dates are still being read. */
  coming: boolean;
  /** Its projects are null when they couldn't be read: then no number is said. */
  org: { name: string; projects: number | null };
}

export function aroundOf({ loading, inOrganisation: inArea, allShown, held, project, goLive, coming, org }: AroundFacts): Around | null {
  if (inArea) return { kind: 'organisation', name: org.name, count: loading ? null : org.projects };
  if (loading) return null;
  if (!project) return { kind: 'organisation', name: org.name, count: null };
  if (allShown) return { kind: 'projects', count: held, open: project.name };
  return { kind: 'project', ...project, goLive, coming };
}

/**
 * Whether a project went live, and the day where it is known, for a reader who may know it (`status.finishes`); `deliveredOn`
 * while its milestone is delivered and waits for its party.
 */
export type WentLive = { done: boolean; on: string | null; deliveredOn?: string } | null;

/**
 * A project's dates as the frame draws them: the contract's, and what the finish forecast gives. Once it is live, the day it went
 * live and nothing after it. Whoever reads no forecast has the contract's date and that day, where they may know it; where they
 * may not, or nobody gave the day, nothing is said past the contract's date, because the project may be over. Nor while its
 * milestone is delivered and waits for its party (E168): it isn't live, and no day after the delivery makes it late.
 * `said`: what whoever reads no forecast is told of the contract's date (`status.finishes`), which the forecast itself says: whether
 * they can read it in the contract, and its own day where that is a day off.
 */
export function goLiveOf(finish: Finish | null, live: WentLive, project: { today: string; startsOn: string | null; finishesOn: string | null }, said: { inContract?: boolean; off?: DayOff } = {}): GoLiveProps | null {
  const due = finish?.contract?.date ?? project.finishesOn;
  if (!due) return null;
  const went: WentLive = finish ? { done: finish.finished !== null, on: finish.finished?.on ?? null } : live;
  const dates = { today: finish?.today ?? project.today, start: project.startsOn, due: { on: due, ...withOff(finish ? (finish.contract ?? {}) : said) }, ...(finish || said.inContract ? {} : { unread: true }) };
  if (went?.done && went.on) return { ...dates, lands: null, metOn: went.on };
  const waits = finish ? !!finish.delivered : !!live?.deliveredOn;
  if (!went || went.done || waits) return { ...dates, lands: null, metOn: null, untold: true };
  return { ...dates, lands: finish?.contract ? goLiveLands(finish) : null, metOn: null };
}

/**
 * Whose matters the number beside Today counts: those of the projects the frame's head names, so that the two always agree. An
 * archived project has no matters, only the values that are still due on it.
 */
export function countedOf(allShown: boolean, held: readonly { id: string }[], project: { id: string; archivedOn: string | null; myRole: string | null } | null): { matters: string[]; values: string | null } {
  if (allShown) return { matters: held.map((p) => p.id), values: null };
  if (!project?.myRole) return { matters: [], values: null };
  return project.archivedOn ? { matters: [], values: project.id } : { matters: [project.id], values: null };
}

const STONES = { on_track: 'done', finished: 'done', at_risk: 'risk', off_track: 'late' } as const satisfies Record<ProjectStatus | 'finished', StoneState>;

/** The stone beside a project's state in words. */
export const stateStone = (state: keyof typeof STONES): (typeof STONES)[keyof typeof STONES] => STONES[state];
