/**
 * What Today's register rows count and open (docs/spaces-and-registers.md section 4), from the
 * drafting state the managers read: kept apart from the hooks so it is tested on its own.
 */
import type { Href } from 'expo-router';
import type { RegisterCounts } from '../commitments/decisions';
import type { VisibleDraftingState } from './data';
import { ALL_DRAFTS_HREF, DRAFT_HREF, registerHref, type DraftPlace } from './registerHref';

/** Each row and the list it opens: one register when everything it counts is in one, else the place that lists them all. */
export function registerCounts(state: Pick<VisibleDraftingState, 'drafts' | 'proposals' | 'pastDate'>): RegisterCounts {
  const drafted = (Object.entries(state.drafts) as [DraftPlace, number][]).filter(([, n]) => n > 0);
  const drafts = drafted.reduce((n, [, count]) => n + count, 0) + state.proposals;
  // Plan's home, at its "Drafts to confirm", lists the drafts of every register and the proposed changes themselves.
  const draftsHref = (drafted.length === 1 && state.proposals === 0 ? DRAFT_HREF[drafted[0]![0]] : ALL_DRAFTS_HREF) as Href;
  const late = (Object.entries(state.pastDate) as [keyof VisibleDraftingState['pastDate'], number][]).filter(([, n]) => n > 0);
  const pastDate = late.reduce((n, [, count]) => n + count, 0);
  // The RAID log lists risks, issues and dependencies together, what needs attention first and the earliest date first among them.
  const pastDateHref = (late.length === 1 ? DRAFT_HREF[late[0]![0]] : registerHref('raid')) as Href;
  return { drafts, draftsHref, pastDate, pastDateHref };
}

