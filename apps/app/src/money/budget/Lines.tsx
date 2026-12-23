import type { ReactNode } from 'react';
import { View } from 'react-native';
import { budgetLinesTitle, budgetPageWords, budgetSpentLeft, budgetUnit, interpolate, pluralise } from '@almodeer/i18n';
import { LineBar, OverBar } from '../../drawings';
import { Act, Acts, Heading, Target, useLook, Words } from '../../kit';
import { web } from '../../ui/web';
import { AmountTable, type AmountRow } from './AmountTable';
import type { BudgetLine, BudgetSeen } from './contract';
import { useSums } from './sums';
import { useColumn } from './useColumn';

export interface LinesProps {
  seen: BudgetSeen;
  tableHref: string;
  onLine: (id: string) => void;
  onAdd: () => void;
  onExport: () => void;
}

/** The lines that stand on the page before the rest go to the full table. */
const SHOWN = 12;
/** One more than fits still fits: "1 more line" takes the room of the line itself. */
const shownOf = (lines: readonly BudgetLine[]) => (lines.length <= SHOWN + 1 ? lines : lines.slice(0, SHOWN));

/** The lines with their budget, what is spent and what is left. The page gives its amounts here and nowhere else. */
export function LinesTable({ seen: { page, forecast, readOnly }, tableHref, onLine, onAdd, onExport }: LinesProps) {
  const { locale, m } = useLook();
  const { lines: w } = budgetPageWords(locale);
  const { table } = useSums(page);
  const shown = shownOf(page.lines);
  const cells = (planned: bigint, spent: bigint): AmountRow['cells'] => [
    { words: table(planned) },
    { words: table(spent), tone: spent === 0n ? 'mute' : undefined },
    spent > planned ? { words: interpolate(w.over, { amount: table(spent - planned) }), tone: 'lateInk' } : { words: table(planned - spent) },
  ];
  return (
    <View>
      <Heading end={readOnly ? undefined : <Act onPress={onAdd}>{m.money.budget.addLine}</Act>}>{budgetLinesTitle(locale, page.lines.length)}</Heading>
      <View style={{ marginTop: 14 }}>
        <AmountTable
          label={budgetLinesTitle(locale, page.lines.length)}
          first={`${w.line}${locale === 'ar' ? '، ' : ', '}${budgetUnit(locale, page.currency)}`}
          heads={[w.budget, w.spent, w.left]}
          rows={[
            ...shown.map((line) => ({ id: line.id, name: line.name, cells: cells(BigInt(line.plannedMinor), BigInt(line.spentMinor)), onOpen: () => onLine(line.id) })),
            ...(page.lines.length > 1 ? [{ id: 'all', name: <>{w.all}</>, cells: cells(forecast.plannedMinor, forecast.spentMinor), total: true }] : []),
          ]}
        />
      </View>
      <View style={{ marginTop: 14 }}>
        <Tools {...{ tableHref, onExport }} more={page.lines.length - shown.length} />
      </View>
    </View>
  );
}

function Tools({ tableHref, onExport, onAdd, more }: Pick<LinesProps, 'tableHref' | 'onExport'> & { onAdd?: () => void; more: number }) {
  const { locale, m } = useLook();
  const { lines: w } = budgetPageWords(locale);
  return (
    <Acts>
      {onAdd ? (
        <Act small onPress={onAdd}>
          {m.money.budget.addLine}
        </Act>
      ) : null}
      <Act small href={tableHref}>
        {more > 0 ? pluralise(locale, w.more, more) : m.money.budget.fullTable}
      </Act>
      <Act small onPress={onExport}>
        {w.export}
      </Act>
    </Acts>
  );
}

/** On a phone each line has its bar, on one scale, and those bars are the table. What would be over the budget stands under them on the same scale. */
export function LineList({ seen: { page, forecast, readOnly }, tableHref, onLine, onAdd, onExport }: LinesProps) {
  const { locale, scale } = useLook();
  const { drawing } = budgetPageWords(locale);
  const { table } = useSums(page);
  const shown = shownOf(page.lines);
  const most = Math.max(1, ...shown.map((line) => Number(line.plannedMinor)));
  const over = [
    { words: drawing.plan, by: forecast.asBudgetedOverMinor },
    { words: drawing.pace, by: forecast.overMinor },
  ].filter(({ by }, i, all): boolean => forecast.case === 'forecast' && by !== null && by > 0n && !(i === 0 && by === all[1]!.by));
  const { gauge, amount } = useColumn([...shown.map((line) => table(line.plannedMinor)), ...over.map(({ by }) => table(by!))]);
  return (
    <View>
      {gauge}
      <View style={{ marginBottom: 14 }}>
        <Heading size="name">{`${budgetLinesTitle(locale, page.lines.length)}${locale === 'ar' ? '، ' : ', '}${budgetUnit(locale, page.currency)}`}</Heading>
      </View>
      <View role="list" style={{ gap: 12 }}>
        {shown.map((line) => {
          const spent = BigInt(line.spentMinor);
          const late = spent > BigInt(line.plannedMinor);
          return (
            <View key={line.id} role="listitem">
              <Target to={{ onPress: () => onLine(line.id) }} style={{ minHeight: 44, paddingVertical: 5 }}>
                {({ hovered }) => (
                  <>
                    <Sided
                      name={
                        <Words record tight weight="500" style={[{ flexShrink: 1 }, hovered ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : null]}>
                          {line.name}
                        </Words>
                      }
                    >
                      {amount(table(line.plannedMinor))}
                    </Sided>
                    <LineBar planned={Number(line.plannedMinor)} spent={Number(line.spentMinor)} most={most} />
                    {spent !== 0n ? (
                      <Words as="small" weight={late ? '600' : '400'} tone={late ? 'lateInk' : 'mute'} style={{ marginTop: 5 }}>
                        {budgetSpentLeft(locale, line, table)}
                      </Words>
                    ) : null}
                  </>
                )}
              </Target>
            </View>
          );
        })}
        {over.map(({ words, by }) => (
          <View key={words} role="listitem" style={{ paddingVertical: 5 }}>
            <Sided
              name={
                <Words tight style={{ flexShrink: 1 }}>
                  <Words weight="600" tone="lateInk">
                    {drawing.over}
                  </Words>
                  {` ${words}`}
                </Words>
              }
            >
              {amount(table(by!), { bold: true, late: true })}
            </Sided>
            <OverBar by={Number(by)} most={most} />
          </View>
        ))}
      </View>
      <View style={{ marginTop: 20 * Math.min(scale, 1.3) }}>
        <Tools {...{ tableHref, onExport }} onAdd={readOnly ? undefined : onAdd} more={page.lines.length - shown.length} />
      </View>
    </View>
  );
}

/** A name with its amount at the end, on one line while both fit, and at the end of the next one where they don't. */
function Sided({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 16, marginBottom: 6 }}>
      {name}
      <View style={{ marginStart: 'auto' }}>{children}</View>
    </View>
  );
}
