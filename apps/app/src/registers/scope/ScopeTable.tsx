import { useMemo } from 'react';
import { feeShare, formatNumber, isolateName, scopePageWords, slipDay, slipDue } from '@almodeer/i18n';
import { Act, Facts, FullTable, useInFrame, useLook, Workbench, Words, type Column } from '../../kit';
import { BackTo } from '../../kit/parts/BackTo';
import type { FindClause } from '../../contract/byHand/useClause';
import { Clause, ClauseSources } from '../clauses';
import { Stands } from './Board';
import type { ScopeActs, ScopeDeliverable, ScopeSeen } from './contract';
import { usePanels } from './usePanels';

/** Every deliverable with everything it has, a row each. A name opens its sheet, as it does on the page; `find` finds a clause for what is changed by hand there. */
export function ScopeTable({ seen, acts, find, back }: { seen: ScopeSeen; acts: ScopeActs; find: FindClause; back: string }) {
  const { locale, m, layout } = useLook();
  const { today } = seen;
  const { open, said, panels } = usePanels(seen, acts, find);
  const w = scopePageWords(locale);
  const name = w.board.label;
  const home = { words: w.table.back, href: back };
  useInFrame({ name, back: home });
  const columns = useMemo<Column<ScopeDeliverable>[]>(() => {
    const p = m.registerPages.columns;
    const note = (words: string | null) => <Words as="note">{words}</Words>;
    const day = (id: string, title: string, of: (one: ScopeDeliverable) => string | null): Column<ScopeDeliverable> => ({
      id,
      title,
      width: 120,
      cell: (one) => note(of(one) && slipDay({ locale, today }, of(one)!, true)),
      sort: of,
    });
    return [
      { id: 'name', title: w.board.name, width: 'rest', cell: (one) => one.name, sort: (one) => one.name },
      { id: 'how', title: w.board.how, width: 250, cell: (one) => <Stands one={one} today={today} /> },
      { id: 'checks', title: p.checks, width: 90, end: true, cell: ({ steps }) => note(steps.checks.length ? `${formatNumber(locale, steps.passed)}/${formatNumber(locale, steps.checks.length)}` : null), sort: ({ steps }) => steps.passed },
      { id: 'work', title: w.table.milestone, width: 210, cell: ({ work }) => (work ? <Facts of={[isolateName(locale, work.name), work.on ? slipDue({ locale, today }, { on: work.on, or: work.or, off: work.off }, true) : null, work.linked ? null : w.board.suggestedDay]} /> : null), sort: ({ work }) => work?.on ?? null },
      day('delivered', p.delivered, ({ steps, work }) => steps.deliverable.deliveredOn ?? work?.delivered?.on ?? null),
      day('review', p.reviewEnds, ({ steps }) => steps.deliverable.reviewEnds),
      day('accepted', p.accepted, ({ steps }) => steps.deliverable.acceptedOn),
      { id: 'fee', title: w.table.fee, width: 120, end: true, cell: ({ fee }) => note(fee === null ? null : fee ? feeShare(locale, fee) : w.board.none), sort: ({ fee }) => fee },
      { id: 'clause', title: w.table.clause, width: 110, cell: ({ at }) => (at ? <Clause at={at} first /> : null) },
    ];
  }, [w, m, locale, today]);
  return (
    <ClauseSources>
      <Workbench
        name={name}
        back={<BackTo {...home} />}
        end={
          <Act small={layout === 'phone'} onPress={() => open({ is: 'export' })}>
            {w.table.export}
          </Act>
        }
        row={said ?? undefined}
      >
        <FullTable label={name} columns={columns} rows={seen.deliverables} idOf={idOf} entry={(one) => ({ note: <Stands one={one} today={today} /> })} onOpen={({ id }) => open({ is: 'one', id })} />
      </Workbench>
      {panels}
    </ClauseSources>
  );
}

const idOf = (one: ScopeDeliverable) => one.id;
