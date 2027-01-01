import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { costMonths, type CostMonth } from '@almodeer/domain';
import { budgetMonth, budgetPageWords, interpolate, pluralise } from '@almodeer/i18n';
import { Act, Lands, Target, useLook, usePlace, useRest, Words, type TargetNode } from '../../kit';
import { web } from '../../ui/web';
import type { BudgetCost, BudgetSeen } from './contract';
import { useSums } from './sums';
import { useColumn } from './useColumn';

interface MonthsProps {
  seen: BudgetSeen;
  onCost: (id: string) => void;
  onImport: () => void;
}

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
  const rest = useRest();
  const { months, awaited } = costMonths(page.costs, { today, finished: finished || readOnly });
  const shown = all || months.length <= STAND + 1 ? months : months.slice(0, STAND);
  const { gauge, amount } = useColumn(shown.map((month) => table(month.totalMinor)));
  const named = (month: string) => budgetMonth(locale, month, today);
  const from = awaited && awaited.from !== awaited.to ? interpolate(w.span, { from: named(awaited.from), to: named(awaited.to) }) : awaited ? named(awaited.to) : '';
  const costsOf = (month: CostMonth<BudgetCost>, i: number) => (open.has(month.month) || month.costs.length <= SHORT + 1 ? month.costs : month.costs.slice(0, SHORT)).filter(() => i < OPEN || open.has(month.month));
  return (
    <View>
      {gauge}
      {months.length === 0 ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {w.none}
        </Words>
      ) : null}
      <View role="list" style={{ marginTop: 4 }}>
        {awaited ? (
          <View role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 16, minHeight: 48 }}>
            <Words weight="600">{from}</Words>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, maxWidth: '100%' }}>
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
            <Lands key={month.month} at={`month:${month.month}`} role="listitem" style={{ borderTopWidth: i || awaited ? 1 : 0, borderColor: c.hair, paddingBottom: listed.length || more ? 6 : 0 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 20, paddingTop: 12, paddingBottom: listed.length ? 4 : 12 }}>
                <Words weight="600">{named(month.month)}</Words>
                <View style={{ marginStart: 'auto' }}>{amount(table(month.totalMinor), { bold: true, body: true })}</View>
              </View>
              {listed.map((cost) => (
                <CostRow key={cost.id} landing={`cost:${cost.id}`} cost={cost} end={amount(table(cost.amountMinor))} onOpen={() => onCost(cost.id)} />
              ))}
              {more > 0 ? (
                <Act small onPress={() => rest(`cost:${month.costs[listed.length]!.id}`, () => setOpen(new Set([...open, month.month])))} said={`${pluralise(locale, listed.length ? w.more : w.show, more)}${locale === 'ar' ? '، ' : ', '}${named(month.month)}`}>
                  {pluralise(locale, listed.length ? w.more : w.show, more)}
                </Act>
              ) : null}
            </Lands>
          );
        })}
      </View>
      {shown.length < months.length ? (
        <View style={{ borderTopWidth: 1, borderColor: c.hair, paddingTop: 6 }}>
          <Act small onPress={() => rest(`month:${months[shown.length]!.month}`, () => setAll(true))}>
            {w.earlier}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

/** What a cost's name needs beside its amount. With less, the amount goes under it. */
const NAMED = 120;

function CostRow({ cost, end, landing, onOpen }: { cost: BudgetCost; end: ReactNode; landing: string; onOpen: () => void }) {
  const node = usePlace<TargetNode>(landing);
  const { scale, touch } = useLook();
  return (
    <Target ref={node} to={{ onPress: onOpen }} ring="inside" style={{ minHeight: touch ? 44 : 34, paddingVertical: 7, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 20 }}>
      {({ hovered }) => (
        <>
          <Words as="note" record style={[{ flexGrow: 1, flexShrink: 1, flexBasis: NAMED * scale, minWidth: 0 }, hovered ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : null]}>
            {cost.description}
          </Words>
          <View style={{ marginStart: 'auto' }}>{end}</View>
        </>
      )}
    </Target>
  );
}
