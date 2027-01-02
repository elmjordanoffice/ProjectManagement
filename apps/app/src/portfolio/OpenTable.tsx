import { useMemo } from 'react';
import { useRouter, type Href } from 'expo-router';
import { datedCommitments } from '@almodeer/domain';
import { columnCount, formatNumber, managementStage, pluralise, portfolioPageWords } from '@almodeer/i18n';
import { Act, Facts, FullTable, useInFrame, useLook, Workbench, Words, type Column } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import type { PortfolioList, PortfolioRow } from './data';
import { PROJECTS, projectHref } from './hrefs';

const idOf = (row: PortfolioRow) => row.id;

/** What stands open in each project, a row a project, the worst first. A name opens the project's page. */
export function OpenTable({ list, onExport }: { list: PortfolioList; onExport: () => void }) {
  const { locale, layout, m } = useLook();
  const router = useRouter();
  const w = portfolioPageWords(locale);
  const { columns: c, title } = w.open;
  const home = { words: w.title, href: PROJECTS };
  useInFrame({ name: title, back: home });
  const columns = useMemo<Column<PortfolioRow>[]>(() => {
    const count = (id: string, words: string, of: (row: PortfolioRow) => number | null | undefined, { tone, over, width = 96 }: { tone?: 'lateInk'; over?: string; width?: number } = {}): Column<PortfolioRow> => ({
      id,
      title: words,
      over,
      width,
      end: true,
      cell: (row) => {
        const n = of(row);
        return (
          <Words as="note" figures align="end" weight={n ? '500' : '400'} tone={!n ? 'mute' : (tone ?? 'ink')}>
            {row.counts ? columnCount(locale, n ?? undefined) : m.portfolio.columns.unknown}
          </Words>
        );
      },
      sort: (row) => of(row) ?? -1,
    });
    const dated = (row: PortfolioRow) => (row.counts ? datedCommitments(row.counts) : null);
    return [
      { id: 'name', title: c.project, width: 'rest', cell: (row) => row.name, sort: (row) => row.name },
      count('open', c.open, (row) => dated(row)?.open, { over: c.commitments }),
      count('late', c.late, (row) => dated(row)?.late, { over: c.commitments, tone: 'lateInk' }),
      count('waits', c.waits, (row) => dated(row)?.lateWaiting, { over: c.commitments, width: 112 }),
      ...(list.rows.some((row) => dated(row)?.unlinked) ? [count('unlinked', c.unlinked, (row) => dated(row)?.unlinked, { over: c.commitments, width: 126 })] : []),
      count('decisions', c.open, (row) => row.counts?.decisionsOpen, { over: c.decisions }),
      count('past', c.late, (row) => row.counts?.decisionsPastDecideBy, { over: c.decisions, tone: 'lateInk' }),
      count('risks', c.risks, (row) => row.counts?.risksNeedAttention, { width: 126 }),
      {
        id: 'stage',
        title: c.stage,
        width: 150,
        cell: (row) => <Words as="note">{m.stages[row.stage]}</Words>,
        sort: (row) => m.stages[row.stage],
      },
    ];
  }, [c, list.rows, locale, m]);
  return (
    <Workbench
      name={title}
      back={<BackTo {...home} />}
      end={
        <Act small={layout === 'phone'} onPress={onExport}>
          {w.export}
        </Act>
      }
    >
      <FullTable
        label={title}
        columns={columns}
        rows={list.rows}
        idOf={idOf}
        entry={(row) => {
          const dated = row.counts ? datedCommitments(row.counts) : null;
          return {
            note: (
              <Facts
                of={[
                  row.needsManager ? w.needs.noManager : !dated ? m.portfolio.columns.unknown : dated.late ? pluralise(locale, w.open.note.late, dated.open, { late: formatNumber(locale, dated.late) }) : dated.open ? pluralise(locale, w.open.note.open, dated.open) : w.open.late.noneOpen,
                  row.counts?.risksNeedAttention ? pluralise(locale, w.open.note.risks, row.counts.risksNeedAttention) : '',
                  row.counts?.decisionsOpen ? pluralise(locale, m.portfolio.project.decisions.open, row.counts.decisionsOpen) : '',
                  managementStage(locale, row.stage, null),
                ]}
              />
            ),
          };
        }}
        onOpen={(row) => router.push(projectHref(row.id) as Href)}
      />
    </Workbench>
  );
}
