import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween, type RaidKind } from '@almodeer/domain';
import { interpolate, type RiskPageWords } from '@almodeer/i18n';
import { Face, Stone } from '../../drawings';
import { useLook, Words, type Column } from '../../kit';
import { linksOf } from '../compute';
import type { Entry } from '../data';
import { personWord, ratingWord, sourcesText, statusWord } from '../words';
import { useCellChanges } from './cells';
import { ByDeputy } from './Part';
import { stateOrder } from './table';
import type { LogPage } from './useLog';
import { lacksWho, stoneOf, told, weWait } from './view';
import { personOf } from './who';

export type ColumnId = 'state' | 'owner' | 'date' | 'response' | 'cause' | 'effect' | 'reviewed' | 'sign' | 'on' | 'raised' | 'tasks' | 'sources' | 'sharing';
/** In the order the table holds them; the ones it opens with come first, and the rest wait to be asked for. */
export const COLUMNS: readonly ColumnId[] = ['state', 'owner', 'date', 'response', 'cause', 'effect', 'reviewed', 'sign', 'on', 'raised', 'tasks', 'sources', 'sharing'];
export const OPENS_WITH: readonly ColumnId[] = ['state', 'owner', 'date', 'response', 'cause', 'effect', 'reviewed'];

/** The columns only some kinds of entry have; every kind has the others. */
const ONLY: Partial<Record<ColumnId, readonly RaidKind[]>> = { response: ['risk', 'issue'], cause: ['risk'], effect: ['risk', 'issue'], sign: ['risk'], on: ['dependency'] };
export const hasColumn = (id: ColumnId, kinds: readonly RaidKind[]) => !ONLY[id] || ONLY[id].some((k) => kinds.includes(k));

const LINE = 20;

export interface Said {
  first: string;
  under: string | null;
}

/** Everything the table says of an entry, in words: what is drawn, what a phone says under its name, and what "Find" looks in. */
export function useEntrySays(page: LogPage, w: RiskPageWords) {
  const { m, locale } = useLook();
  return useMemo(() => {
    const p = m.registerPages;
    const words = { m, locale };
    const date = (on: string | null) => (on ? w.shortDay(on) : '');
    const rating = (e: Entry): string | null => {
      const { likelihood, impact } = e.fields as { likelihood?: never; impact?: never };
      const l = ratingWord(words, 'likelihood', likelihood ?? null);
      const i = ratingWord(words, 'impact', impact ?? null);
      return l && i ? interpolate(w.map.at, { likelihood: l, impact: locale === 'en' ? i.toLowerCase() : i }) : w.map.unrated;
    };
    const whoOf = (e: Entry) => (e.kind === 'assumption' ? (e.verifier ?? e.owner) : e.owner);
    const state = (e: Entry): Said => {
      const at = stoneOf(e);
      if (at === 'done') return { first: statusWord(words, e.kind, e.status), under: date(e.closedOn) || null };
      const lacks = lacksWho(e);
      if (at === 'late') return { first: w.pastBy(e.kind === 'assumption' ? 'check' : 'review', calendarDaysBetween(e.dueOn!, page.log.today)), under: lacks ? w.lacks[lacks] : null };
      return { first: at === 'risk' ? p.needsAttention : statusWord(words, e.kind, e.status), under: e.asksIfHeld ? w.asks : lacks ? w.lacks[lacks] : e.kind === 'risk' ? rating(e) : null };
    };
    const text: Record<ColumnId, (e: Entry) => string> = {
      state: (e) => [state(e).first, state(e).under].filter(Boolean).join(' · '),
      owner: (e) => (whoOf(e) ? personWord(words, whoOf(e)) : w.lacks[e.kind === 'assumption' ? 'verifier' : 'owner']),
      date: (e) => date(e.dueOn),
      response: (e) => told(e, e.kind === 'issue' ? 'action' : 'response') ?? '',
      cause: (e) => told(e, 'cause') ?? '',
      effect: (e) => told(e, e.kind === 'issue' ? 'impact' : 'effect') ?? '',
      reviewed: (e) => date(e.lastReviewedOn),
      sign: (e) => told(e, 'earlySign') ?? '',
      on: (e) => {
        if (e.kind !== 'dependency') return '';
        const party = page.parties.find((x) => x.id === (e.fields as { onPartyId?: string | null }).onPartyId);
        const on = e.onPerson?.name ?? party?.name ?? null;
        return on ? w.waitsOn(weWait(e) ? 'we_wait' : 'they_wait', on) : '';
      },
      raised: (e) => date(e.raisedOn),
      tasks: (e) => linksOf(page.log.links, e.id, (o) => o.type === 'plan_task').map((l) => l.end.label ?? '').filter(Boolean).join(locale === 'ar' ? '، ' : ', '),
      sources: (e) => sourcesText(words, e, page.clauses),
      sharing: (e) => p.sharing[e.sharing],
    };
    return {
      state,
      text,
      whoOf,
      /** What "Find" looks in: the name and every column. */
      all: (e: Entry) => [e.title, e.label ?? '', e.description ?? '', ...COLUMNS.map((id) => text[id](e))],
    };
  }, [m, locale, page.log.today, page.log.links, page.clauses, page.parties, w]);
}
export type EntrySays = ReturnType<typeof useEntrySays>;

const WIDTH: Record<ColumnId, number | 'rest'> = { state: 188, owner: 176, date: 84, response: 'rest', cause: 230, effect: 230, reviewed: 128, sign: 230, on: 190, raised: 96, tasks: 200, sources: 170, sharing: 170 };
const DATES: readonly ColumnId[] = ['date', 'reviewed', 'raised'];
const HELD: Partial<Record<ColumnId, (e: Entry) => string | null>> = { date: (e) => e.dueOn, reviewed: (e) => e.lastReviewedOn, raised: (e) => e.raisedOn };

/** The columns that are shown, the name first. A column nobody has written anything in isn't drawn. */
export function useLogColumns({ page, w, says, shown }: { page: LogPage; w: RiskPageWords; says: EntrySays; shown: readonly ColumnId[] }): Column<Entry>[] {
  const { scale, layout } = useLook();
  const tablet = layout === 'tablet';
  const phone = layout === 'phone';
  const { parties } = page;
  const { today } = page.log;
  const changes = useCellChanges(page, w);
  return useMemo(() => {
    const words = (said: string) =>
      said ? (
        <Words as="note" record={2} balance={false}>
          {said}
        </Words>
      ) : (
        ''
      );
    const cell: Partial<Record<ColumnId, (e: Entry) => ReactNode>> = {
      state: (e) => <StateOf e={e} said={says.state(e)} />,
      owner: (e) => {
        const who = says.whoOf(e);
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} {...(who ? null : { role: 'img' as const, 'aria-label': says.text.owner(e) })}>
            <Face size="small" {...(who ? personOf({ parties }, who) : { side: 'none' as const })} />
            {who && !tablet ? (
              <Words as="note" style={{ flexShrink: 1 }}>
                {w.person(says.text.owner(e))}
              </Words>
            ) : null}
          </View>
        );
      },
    };
    const name: Column<Entry> = {
      id: 'entry',
      title: w.log.col.entry,
      width: 'rest',
      sort: (e) => e.number ?? 0,
      ...(changes.entry ? { change: changes.entry } : null),
      // A phone's row takes the name itself, and says its number under it.
      cell: phone ? (e) => e.title : (e) => (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {e.state === 'draft' ? (
            <View style={{ width: 30 * scale, height: LINE * scale, justifyContent: 'center' }}>{e.origin === 'deputy' ? <ByDeputy size={16} /> : <Stone state="forecast" />}</View>
          ) : (
            <Words as="note" tone="mute" figures style={{ width: 30 * scale, flexShrink: 0 }}>
              {e.label ?? ''}
            </Words>
          )}
          <Words as="note" weight="500" record="longer" style={{ flex: 1 }}>
            {e.title}
          </Words>
        </View>
      ),
    };
    return [
      name,
      ...shown.map((id): Column<Entry> => {
        const at = HELD[id];
        return {
          id,
          title: w.log.col[id],
          width: id === 'owner' && tablet ? 76 : WIDTH[id],
          end: DATES.includes(id),
          sort: id === 'state' ? (e) => stateOrder(e, today) : (at ?? ((e) => says.text[id](e) || null)),
          ...(changes[id] ? { change: changes[id] } : null),
          cell: cell[id] ?? (DATES.includes(id) ? says.text[id] : (e) => words(says.text[id](e))),
        };
      }),
    ];
  }, [parties, today, changes, w, says, shown, scale, tablet, phone]);
}

/** An entry's state: its stone, the word, and under them what it lacks, how it is rated or how late it is. */
export function StateOf({ e, said }: { e: Entry; said: Said }) {
  const { scale } = useLook();
  const at = stoneOf(e);
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ width: 16 * scale, height: LINE * scale, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Stone state={at} />
      </View>
      <View style={{ flexShrink: 1 }}>
        <Words as="note" weight={at === 'late' ? '600' : undefined} tone={at === 'late' ? 'lateInk' : 'ink'}>
          {said.first}
        </Words>
        {said.under ? (
          <Words as="note" tone="mute">
            {said.under}
          </Words>
        ) : null}
      </View>
    </View>
  );
}
