import { useMemo } from 'react';
import { budgetLinesTitle, budgetPageWords, budgetSpentLeft, budgetUnit, interpolate } from '@almodeer/i18n';
import { Act, Acts, Done, Facts, FullTable, useInFrame, useLook, Workbench, Words, type Column } from '../../kit';
import { BackTo } from '../../kit/parts/BackTo';
import type { BudgetActs, BudgetLine, BudgetSeen } from './contract';
import { Amount, useSums } from './sums';
import { useColumn } from './useColumn';
import { DONE, usePanels } from './usePanels';

/** Every line with everything it has, a row each. A name opens its sheet, as it does on the page. */
export function BudgetTable({ seen, acts, back }: { seen: BudgetSeen; acts: BudgetActs; back: string }) {
  const { locale, m, layout } = useLook();
  const { page, forecast, readOnly } = seen;
  const { open, did, panels } = usePanels(seen, acts, null);
  const w = budgetPageWords(locale);
  const b = m.money.budget;
  const { table } = useSums(page);
  const amounts = useMemo(() => page.lines.flatMap((line) => [line.plannedMinor, line.spentMinor, line.earnedMinor]).concat(page.plannedMinor, page.spentMinor).map(table), [page, table]);
  const { gauge, amount } = useColumn(amounts, { bold: true });
  const title = budgetLinesTitle(locale, page.lines.length);
  const home = { words: b.title, href: back };
  useInFrame({ name: title, back: home });
  const columns = useMemo<Column<BudgetLine>[]>(() => {
    const sum = (id: string, words: string, of: (line: BudgetLine) => bigint, late: (line: BudgetLine) => boolean = () => false): Column<BudgetLine> => ({
      id,
      title: words,
      width: 132,
      end: true,
      cell: (line) => amount(table(of(line)), { bold: late(line), late: late(line) }),
      sort: (line) => Number(of(line)),
    });
    // One that no line has yet has no column. A line's own sheet is where it is written.
    const words = (id: string, title: string, width: number, of: (line: BudgetLine) => string | null): Column<BudgetLine>[] =>
      page.lines.some(of)
        ? [
            {
              id,
              title,
              width,
              cell: (line) => (
                <Words as="note" record>
                  {of(line)}
                </Words>
              ),
              sort: (line) => of(line) ?? '',
            },
          ]
        : [];
    const [planned, spent] = [(line: BudgetLine) => BigInt(line.plannedMinor), (line: BudgetLine) => BigInt(line.spentMinor)];
    return [
      { id: 'name', title: w.lines.line, width: 'rest', cell: (line) => line.name, sort: (line) => line.name },
      sum('budget', b.columns.budget, planned),
      sum('spent', b.columns.spent, spent, (line) => spent(line) > planned(line)),
      sum('remaining', b.columns.left, (line) => planned(line) - spent(line), (line) => spent(line) > planned(line)),
      { ...sum('worth', w.line.worth, (line) => BigInt(line.earnedMinor)), width: 156 },
      ...words('category', b.columns.category, 150, (line) => line.category),
      ...words('role', b.columns.role, 170, (line) => line.role),
      ...words('counts', b.columns.counts, 240, (line) => (line.countsRest ? b.countsRest : line.taskName)),
    ];
  }, [b, w, table, amount, page.lines]);
  const [planned, spent] = [BigInt(page.plannedMinor), BigInt(page.spentMinor)];
  const bold = (minor: bigint) => amount(table(minor), { bold: true });
  const total = {
    name: w.lines.total,
    sums: { budget: bold(planned), spent: bold(spent), remaining: amount(table(planned - spent), { bold: true, late: spent > planned }), worth: bold(forecast.earnedMinor) },
    note: <Facts of={[budgetSpentLeft(locale, page, table), interpolate(w.lines.worth, { worth: table(forecast.earnedMinor) })]} />,
    end: <Amount>{table(planned)}</Amount>,
  };
  return (
    <>
      {gauge}
      <Workbench
        name={title}
        count={budgetUnit(locale, page.currency)}
        back={<BackTo {...home} />}
        end={
          <Acts>
            {readOnly ? null : (
              <Act small={layout === 'phone'} onPress={() => open({ is: 'newLine' })}>
                {b.addLine}
              </Act>
            )}
            <Act small={layout === 'phone'} onPress={() => open({ is: 'export' })}>
              {w.lines.export}
            </Act>
          </Acts>
        }
        row={did ? <Done key={did.words} {...did} landing={DONE} /> : undefined}
      >
        <FullTable
          label={title}
          columns={columns}
          rows={page.lines}
          idOf={idOf}
          entry={(line) => ({
            note: <Facts of={[budgetSpentLeft(locale, line, table), line.earnedMinor === '0' ? null : interpolate(w.lines.worth, { worth: table(line.earnedMinor) })]} />,
            end: <Amount>{table(line.plannedMinor)}</Amount>,
          })}
          total={page.lines.length > 1 ? total : undefined}
          onOpen={(line) => open({ is: 'line', id: line.id })}
        />
      </Workbench>
      {panels}
    </>
  );
}

const idOf = (line: BudgetLine) => line.id;
