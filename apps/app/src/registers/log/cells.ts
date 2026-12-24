/** What a manager changes of an entry in its row of the full table: a second press or Enter opens the cell. Its state, its rating and who can see it are given on the entry's own page. */
import { useMemo } from 'react';
import { ENTRY_WORDS } from '@almodeer/domain';
import { interpolate, type RiskPageWords } from '@almodeer/i18n';
import { useLook } from '../../kit';
import type { CellChange } from '../../kit/parts/contract';
import { entryChange, type EntryInput, type EntrySet } from '../../lib/instant/kinds/entry';
import { toChoose } from '../../lib/toChoose';
import { useSaid } from '../../plan/said';
import { useInstant } from '../../state/history';
import { initialsOf } from '../../ui/initials';
import type { Entry } from '../data';
import type { ColumnId } from './columns';
import { ownersOf, peopleOf } from './pick';
import type { LogPage } from './useLog';
import { told } from './view';

type Text = 'response' | 'action' | 'cause' | 'effect' | 'impact' | 'earlySign';
/** Which of its own words a column holds for each kind; a kind without one has nothing there. */
const TEXTS: Partial<Record<ColumnId, Partial<Record<Entry['kind'], Text>>>> = {
  response: { risk: 'response', issue: 'action' },
  cause: { risk: 'cause' },
  effect: { risk: 'effect', issue: 'impact' },
  sign: { risk: 'earlySign' },
};
/** The date that matters for each kind, by the field that holds it. */
const DATE = { risk: 'reviewOn', issue: 'reviewOn', assumption: 'confirmBy', dependency: 'neededBy' } as const satisfies Partial<Record<Entry['kind'], keyof EntrySet>>;

export type CellOf = (e: Entry) => CellChange | null;

export function useCellChanges(page: Pick<LogPage, 'parties' | 'edits'> & { log: Pick<LogPage['log'], 'today'> }, w: RiskPageWords): Partial<Record<'entry' | ColumnId, CellOf>> {
  const { m, locale, layout } = useLook();
  const instant = useInstant();
  const say = useSaid();
  const { parties, edits } = page;
  const { today } = page.log;
  return useMemo(() => {
    if (!edits) return {};
    const give = (e: Entry, column: 'entry' | ColumnId, set: Omit<EntryInput, 'entryId'>) => {
      const { undo, done } = instant(entryChange, { entryId: e.id, ...set }, e.version);
      say.success(interpolate(w.log.cell, { label: e.label ?? e.title, column: w.log.col[column] }), { label: m.plan.undo, run: undo });
      return done.then(({ standing }) => standing !== 'refused');
    };
    const confirmed =
      (cell: CellOf): CellOf =>
      (e) =>
        e.state === 'confirmed' ? cell(e) : null;
    const text = (column: ColumnId): CellOf =>
      confirmed((e) => {
        const field = TEXTS[column]?.[e.kind];
        return field ? { as: 'words', said: told(e, field) ?? '', most: ENTRY_WORDS.text, onGive: (words) => give(e, column, { [field]: words }) } : null;
      });
    const [ours, all] = [ownersOf(parties), peopleOf(parties)];
    return {
      entry: confirmed((e) => ({ as: 'words', said: e.title, needed: true, most: ENTRY_WORDS.title, onGive: (words) => (words ? give(e, 'entry', { title: words }) : undefined) })),
      owner: confirmed((e) => {
        const checks = e.kind === 'assumption';
        const now = checks ? e.verifier : e.owner;
        const people = toChoose(checks ? all : ours, [now?.id]);
        const none = w.lacks[checks ? 'verifier' : 'owner'];
        return {
          as: 'one',
          // A tablet's column shows the initials alone, so they are part of what it is called there.
          said: now ? [...(layout === 'tablet' ? [initialsOf(now.name)] : []), now.name].join(locale === 'ar' ? '، ' : ', ') : none,
          ways: [...people.map((p) => ({ id: p.id, words: p.name, on: p.id === now?.id })), { id: null, words: none, on: !now }],
          onGive: (id) => {
            const person = people.find((p) => p.id === id);
            return give(e, 'owner', { [checks ? 'verifier' : 'owner']: person ? { id: person.id, name: person.name, onProject: true } : null });
          },
        };
      }),
      date: confirmed((e) => {
        const field = e.kind in DATE ? DATE[e.kind as keyof typeof DATE] : null;
        return field ? { as: 'day', said: e.dueOn ? w.shortDay(e.dueOn) : '', day: e.dueOn, today, onGive: (day) => give(e, 'date', { [field]: day }) } : null;
      }),
      response: text('response'),
      cause: text('cause'),
      effect: text('effect'),
      sign: text('sign'),
    };
  }, [parties, edits, today, w, m, locale, layout, instant, say]);
}
