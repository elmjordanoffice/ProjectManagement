/**
 * Budget (docs/ui/pages/roles.md section 12): what the work would cost in the end, drawn on the whole budget; where the
 * extra comes from; how it is worked out; the lines and the costs. For the managers alone. Amounts stand by line, never
 * by person, and no line is drawn over a calendar, because a budget has no months.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import { BUDGET_WIDE } from '@almodeer/charts';
import { budgetCostsTo, budgetHeadline, budgetPageWords } from '@almodeer/i18n';
import { BudgetBar } from '../../drawings';
import { Act, Acts, Band, Brief, Done, Go, LargeThing, Second, useInFrame, useLook, usePage, Words, type Did } from '../../kit';
import { Two } from '../../registers/Two';
import { scrollToPart } from '../../ui/web';
import type { BudgetActs, BudgetOpen, BudgetSeen } from './contract';
import { Extra } from './Extra';
import { LineList, LinesTable, type LinesProps } from './Lines';
import { COSTS, Months } from './Months';

import { DONE, usePanels } from './usePanels';
import { Working } from './Working';

export interface BudgetViewProps {
  seen: BudgetSeen;
  acts: BudgetActs;
  /** What stands open when the page comes. */
  opens?: BudgetOpen;
  /** It was opened for its costs. */
  toCosts?: boolean;
  /** Where the full table is. */
  tableHref: string;
}

export function BudgetView({ seen, acts, opens = null, toCosts = false, tableHref }: BudgetViewProps) {
  const { locale, m } = useLook();
  const { page, forecast, today } = seen;
  const { open, did, panels } = usePanels(seen, acts, opens);
  const name = m.money.budget.title;
  useInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  useEffect(() => {
    if (toCosts) scrollToPart(COSTS, true);
  }, [toCosts]);
  const parts: PartsProps = { seen, tableHref, did, open, onLine: (id) => open({ is: 'line', id }), onAdd: () => open({ is: 'newLine' }), onExport: () => open({ is: 'export' }) };
  const begun = page.lines.length > 0;
  return (
    <>
      <Brief
        name={name}
        end={
          begun ? (
            <Words as="note" tone="mute" align="end" style={{ flexShrink: 1 }}>
              {budgetCostsTo(locale, forecast.costsTo, today)}
            </Words>
          ) : undefined
        }
        top={
          <>
            <LargeThing says={budgetHeadline({ locale, today }, forecast, page)} />
            {begun ? <Top {...parts} /> : <Begin {...parts} />}
          </>
        }
      >
        {begun ? (
          <>
            <Band ground="quiet">
              {page.costs.length ? (
                <Two apart={44}>
                  <Extra page={page} tableHref={tableHref} />
                  <Working seen={seen} />
                </Two>
              ) : (
                <Working seen={seen} />
              )}
            </Band>
            <Band>
              <Records {...parts} />
            </Band>
          </>
        ) : null}
      </Brief>
      {panels}
    </>
  );
}

interface PartsProps extends LinesProps {
  did: Did | null;
  open: (what: BudgetOpen) => void;
}

/** Whether the lines are one bar with their names under it, or a bar each. */
const useOneBar = () => {
  const { scale } = useLook();
  return usePage().width / scale >= BUDGET_WIDE;
};

function Top(props: PartsProps) {
  const { seen, open, did, onLine } = props;
  const { page, forecast, readOnly } = seen;
  const { m } = useLook();
  const one = useOneBar();
  const forecasts = forecast.case === 'forecast';
  const ways = readOnly ? null : (
    <View style={{ gap: 8 }}>
      <Acts>
        <Second onPress={() => open({ is: 'import' })}>{m.money.budget.importCosts}</Second>
        <Act onPress={() => open({ is: 'newCost' })}>{m.money.budget.addCost}</Act>
      </Acts>
      {did ? <Done key={did.words} {...did} landing={DONE} /> : null}
    </View>
  );
  if (!one)
    return (
      <View style={{ marginTop: 16, gap: 28 }}>
        {ways}
        <LineList {...props} />
      </View>
    );
  return (
    <View style={{ marginTop: 20, gap: 30 }}>
      <BudgetBar
        lines={page.lines}
        plannedMinor={page.plannedMinor}
        planMinor={forecasts ? forecast.asBudgetedMinor : null}
        paceMinor={forecasts ? forecast.atRateMinor : null}
        money={page}
        onLine={onLine}
      />
      {ways}
    </View>
  );
}

/** No line yet: what a line is, and the first step. */
function Begin({ seen: { readOnly }, open, onAdd }: PartsProps) {
  const { locale, m } = useLook();
  const { layout } = useLook();
  return (
    <View style={{ marginTop: 14, gap: 24, maxWidth: 620 }}>
      <Words tone="mute">{budgetPageWords(locale).begin}</Words>
      {readOnly ? null : (
        <Acts>
          <Go onPress={onAdd} wide={layout === 'phone'}>
            {m.money.budget.addLine}
          </Go>
          <Act onPress={() => open({ is: 'import' })}>{m.money.budget.importCosts}</Act>
        </Acts>
      )}
    </View>
  );
}

/** The lines and the costs. On a phone the bars are the lines already. */
function Records(props: PartsProps) {
  const { seen, open } = props;
  const months = <Months seen={seen} onCost={(id) => open({ is: 'cost', id })} onImport={() => open({ is: 'import' })} />;
  if (!useOneBar()) return months;
  return (
    <Two>
      <LinesTable {...props} />
      {months}
    </Two>
  );
}
