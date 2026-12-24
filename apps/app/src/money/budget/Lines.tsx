import type { ReactNode } from 'react';
import { View } from 'react-native';
import { budgetPageWords, budgetSpentLeft, budgetUnit, pluralise } from '@almodeer/i18n';
import { LineBar, OverBar } from '../../drawings';
import { Act, Target, useLook, Words } from '../../kit';
import { web } from '../../ui/web';
import type { BudgetLine, BudgetSeen } from './contract';
import { useSums } from './sums';
import { useColumn } from './useColumn';

interface LinesProps {
  seen: BudgetSeen;
  tableHref: string;
  onLine: (id: string) => void;
}

/** The lines that stand on the page before the rest go to the full table. */
const SHOWN = 12;
/** One more than fits still fits: "1 more line" takes the room of the line itself. */
const shownOf = (lines: readonly BudgetLine[]) => (lines.length <= SHOWN + 1 ? lines : lines.slice(0, SHOWN));

/** Where one bar can't hold every name, each line has its own, on one scale. What would be over the budget stands under them on the same scale. */
export function LineList({ seen: { page, forecast }, tableHref, onLine }: LinesProps) {
  const { locale } = useLook();
  const { drawing, lines } = budgetPageWords(locale);
  const { table } = useSums(page);
  const shown = shownOf(page.lines);
  const more = page.lines.length - shown.length;
  const most = Math.max(1, ...shown.map((line) => Number(line.plannedMinor)));
  const over = [
    { words: drawing.plan, by: forecast.asBudgetedOverMinor },
    { words: drawing.pace, by: forecast.overMinor },
  ].filter(({ by }, i, all): boolean => forecast.case === 'forecast' && by !== null && by > 0n && !(i === 0 && by === all[1]!.by));
  const { gauge, amount } = useColumn([...shown.map((line) => table(line.plannedMinor)), ...over.map(({ by }) => table(by!))]);
  return (
    <View>
      {gauge}
      <Words as="small" weight="400" tone="mute">
        {budgetUnit(locale, page.currency)}
      </Words>
      <View role="list" style={{ gap: 12, marginTop: 10 }}>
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
      {more > 0 ? (
        <View style={{ marginTop: 14 }}>
          <Act small href={tableHref}>
            {pluralise(locale, lines.more, more)}
          </Act>
        </View>
      ) : null}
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
