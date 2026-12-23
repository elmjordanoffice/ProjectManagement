import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { costMonths, type CostMonth } from '@almodeer/domain';
import { budgetMonth, budgetPageWords, budgetUnit, interpolate, pluralise } from '@almodeer/i18n';
import { Act, Heading, Target, useLook, Words } from '../../kit';
import { web } from '../../ui/web';
import type { BudgetCost, BudgetSeen } from './contract';
import { useSums } from './sums';
import { useColumn } from './useColumn';

interface MonthsProps {
  seen: BudgetSeen;
  onCost: (id: string) => void;
  onImport: () => void;
}

/** The heading a link to the costs lands on. */
export const COSTS = 'costs';
/** The months whose costs stand open; the ones before them give their total until they are asked for. */
const OPEN = 3;
/** The months that stand at all, before the earlier ones are asked for. */
const STAND = 6;
/** The costs of one month before the rest are asked for. */
const SHORT = 6;

/** Each month's total and its costs, newest first, with the months whose costs haven't come. */
export function Months({ seen: { page, today, finished, readOnly }, onCost, onImport }: MonthsProps) {
  const { c, locale } = useLook();
  const { costs: w } = budgetPageWords(locale);
  const { table } = useSums(page);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [all, setAll] = useState(false);
  const { months, awaited } = costMonths(page.costs, { today, finished: finished || readOnly });
  const shown = all || months.length <= STAND + 1 ? months : months.slice(0, STAND);
  const { gauge, amount } = useColumn(shown.map((month) => table(month.totalMinor)));
  const named = (month: string) => budgetMonth(locale, month, today);
  const from = awaited && awaited.from !== awaited.to ? interpolate(w.span, { from: named(awaited.from), to: named(awaited.to) }) : awaited ? named(awaited.to) : '';
  const costsOf = (month: CostMonth<BudgetCost>, i: number) => (open.has(month.month) || month.costs.length <= SHORT + 1 ? month.costs : month.costs.slice(0, SHORT)).filter(() => i < OPEN || open.has(month.month));
  return (
    <View>
      {gauge}
      <Heading
        id={COSTS}
        end={
          <Words as="note" tone="mute">
            {budgetUnit(locale, page.currency)}
          </Words>
        }
      >
        {w.title}
      </Heading>
      {months.length === 0 ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {w.none}
        </Words>
      ) : null}
      <View role="list" style={{ marginTop: 4 }}>
        {awaited ? (
          <View role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16, minHeight: 48 }}>
            <Words weight="600">{from}</Words>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
              <Words as="note" tone="mute">
                {w.notEntered}
              </Words>
              <Act small onPress={onImport} said={interpolate(w.importSaid, { month: from })}>
                {w.import}
              </Act>
            </View>
          </View>
        ) : null}
        {shown.map((month, i) => {
          const listed = costsOf(month, i);
          const more = month.costs.length - listed.length;
          return (
            <View key={month.month} role="listitem" style={{ borderTopWidth: i || awaited ? 1 : 0, borderColor: c.hair, paddingBottom: listed.length || more ? 6 : 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 20, paddingTop: 12, paddingBottom: listed.length ? 4 : 12 }}>
                <Words weight="600">{named(month.month)}</Words>
                {amount(table(month.totalMinor), { bold: true, body: true })}
              </View>
              {listed.map((cost) => (
                <CostRow key={cost.id} cost={cost} end={amount(table(cost.amountMinor))} onOpen={() => onCost(cost.id)} />
              ))}
              {more > 0 ? (
                <Act small onPress={() => setOpen(new Set([...open, month.month]))} said={`${pluralise(locale, listed.length ? w.more : w.show, more)}, ${named(month.month)}`}>
                  {pluralise(locale, listed.length ? w.more : w.show, more)}
                </Act>
              ) : null}
            </View>
          );
        })}
      </View>
      {shown.length < months.length ? (
        <View style={{ borderTopWidth: 1, borderColor: c.hair, paddingTop: 6 }}>
          <Act small onPress={() => setAll(true)}>
            {w.earlier}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

function CostRow({ cost, end, onOpen }: { cost: BudgetCost; end: ReactNode; onOpen: () => void }) {
  const { touch } = useLook();
  return (
    <Target to={{ onPress: onOpen }} ring="inside" style={{ minHeight: touch ? 44 : 34, paddingVertical: 7, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 20 }}>
      {({ hovered }) => (
        <>
          <Words as="note" record style={[{ flex: 1, minWidth: 0 }, hovered ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : null]}>
            {cost.description}
          </Words>
          {end}
        </>
      )}
    </Target>
  );
}
