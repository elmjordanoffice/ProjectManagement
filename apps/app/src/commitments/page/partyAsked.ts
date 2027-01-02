import type { Matter, ProjectRole } from '@almodeer/domain';
import { inTurn } from '../../today/hand/order';
import { rowActs, rowSaid, type RowAt, type RowNote } from '../../today/all/across';
import { PAGE_HREF } from '../../shell/navOrder';

/** What the project team waits for from the reader that is no piece of work of theirs: an answer, finished work to accept, a report to read. */
export interface PartyAsked {
  key: string;
  name: string;
  notes: RowNote[];
  act: { words: string; href: string } | null;
  /** Only they can answer it, so it comes before late work of their own too. */
  first: boolean;
}

/** What has a panel of its own on Today is opened there. */
const PANEL: Record<string, string> = { accept: '?accept=open' };

/** The matters of the project's Today that are no commitment, in the same order and the same words, so that the two pages say the same. */
export function askedOf(matters: readonly Matter[], at: RowAt, role: ProjectRole | null): PartyAsked[] {
  return inTurn(matters).flatMap((matter): PartyAsked[] => {
    if (matter.kind === 'own' || matter.kind === 'asked') return [];
    const { name, notes } = rowSaid(matter, at);
    const [act] = rowActs(matter, at, role, { late: '', open: '' });
    const href = !act ? null : 'href' in act.opens ? act.opens.href : 'today' in act.opens ? `${PAGE_HREF.today}${act.opens.today}` : `${PAGE_HREF.today}${'form' in act.opens ? (PANEL[act.opens.form] ?? '') : ''}`;
    return [{ key: matter.key, name, notes, act: act && href ? { words: act.words, href } : null, first: matter.kind === 'answer' || matter.kind === 'pack' || matter.kind === 'sign' }];
  });
}
