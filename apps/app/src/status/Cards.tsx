/**
 * The finish forecast's card and budget against work done's card (docs/reports-and-sponsor.md
 * sections 6.2, 6.3, 7.3 and 7.4): each titled with its answer, its visual beneath the title and its
 * sentence beneath the visual, with the method or the detail in plain words. With too little data
 * the card says what is missing, to the managers as an action and to everyone else as a fact, and
 * draws nothing misleading.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { budgetWords, flowReleaseForecastLines, forecastMethod, forecastSentence, forecastTitle, interpolate, moneyText, releaseForecastLines, type FlowReleaseForWords, type ForecastReader } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { VisualCard } from '../overview/TodayVisuals';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text } from '../ui';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { BudgetBars, FinishForecast } from '../visuals';
import type { BudgetSummary, ForecastView } from './data';

/**
 * How the forecast is worked out, one tap away under the card, with the basis it rests on. On agile
 * work, one line per release comes first: at the points per sprint, or in continuous flow at the
 * items finished per week (docs/delivery-and-agile.md sections 14.4 and 17.3).
 */
export function ForecastMethod({ forecast, open: startOpen = false }: { forecast: ForecastView; open?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(startOpen);
  const method = forecastMethod(t.locale, forecast, forecast.calendar);
  const agile = forecast.agile;
  const releases = !agile ? [] : agile.method === 'flow' ? flowReleaseForecastLines(t.locale, agile.releases.filter((r): r is typeof r & FlowReleaseForWords => 'flow' in r)) : releaseForecastLines(t.locale, agile.releases);
  if (!method && releases.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={t.m.reporting.forecast.method.title} variant="quiet" size="small" icon={open ? CaretUpIcon : CaretDownIcon} iconEnd aria-expanded={open} onPress={() => setOpen(!open)} />
      </View>
      {open ? (
        <View style={{ gap: space[2] }} testID="forecast-method">
          {releases.map((line) => (
            <Text key={line} variant="body">
              {line}
            </Text>
          ))}
          {method ? (
            <>
              <Text variant="body">
                <Text variant="body" weight="600">
                  {method.earliest}
                </Text>{' '}
                {method.earliestBody}
              </Text>
              <Text variant="body">
                <Text variant="body" weight="600">
                  {method.likely}
                </Text>{' '}
                {method.likelyBody}
              </Text>
              <Text variant="body">{method.closing}</Text>
              <Text variant="footnote" tone="muted">
                {method.basis}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The finish forecast: its title states the answer, the band beneath it and the sentence beneath the
 * band. `reader` is who may act on what is missing: the managers are told what to do.
 */
export function ForecastCard({ forecast, reader, title, onContract, testID }: { forecast: ForecastView; reader: ForecastReader; title?: string; onContract?: () => void; testID?: string }) {
  const t = useTheme();
  const [method, setMethod] = useState(false);
  const answer = forecastTitle(t.locale, forecast, reader);
  const sentence = forecastSentence(t.locale, forecast, reader);
  const drawn = forecast.earliest !== null;
  return (
    <VisualCard title={title ?? answer} note={title ? answer : undefined} testID={testID}>
      {drawn ? (
        <FinishForecast
          marks={{ today: forecast.today, earliest: forecast.earliest!, likely: forecast.likely, latest: forecast.latest, contract: forecast.contract }}
          title={answer}
          summary={sentence}
          onLikely={forecast.case === 'range' ? () => setMethod(true) : undefined}
          onContract={onContract}
        />
      ) : null}
      <Text variant="body" testID={testID ? `${testID}-sentence` : undefined}>
        {sentence}
      </Text>
      <ForecastMethod key={method ? 'open' : 'shut'} forecast={forecast} open={method} />
    </VisualCard>
  );
}

/**
 * Budget against work done with the forecast to completion. `reader` is the managers, who are told
 * how to add a budget, or the sponsor, who reads the totals and is told none is entered.
 */
export function BudgetCard({
  budget,
  reader,
  title,
  onSpent,
  testID,
  bare = false,
}: {
  budget: BudgetSummary | null;
  reader: 'manager' | 'sponsor';
  title?: string;
  onSpent?: () => void;
  testID?: string;
  /** Inside a block that is a card already: the sentence, visual and detail without a card of their own. */
  bare?: boolean;
}) {
  const t = useTheme();
  if (!budget) return null;
  const f = budget.forecast;
  const money = budget.money;
  const w = budgetWords(t.locale, f, money, reader);
  const v = t.m.sponsor.visuals;
  const amount = (minor: bigint) => moneyText(t.locale, minor, money);
  const b = t.m.money.budget;
  const drawn = f.case !== 'no_lines';
  const summary = interpolate(f.atRateMinor !== null ? v.budgetSummaryForecast : v.budgetSummary, {
    spent: amount(f.spentMinor),
    earned: amount(f.earnedMinor),
    forecast: f.atRateMinor !== null ? amount(f.atRateMinor) : '',
    budget: amount(f.plannedMinor),
  });
  const body = (
    <>
      {drawn ? (
        <BudgetBars
          planned={f.plannedMinor}
          spent={f.spentMinor}
          earned={f.earnedMinor}
          forecast={f.case === 'forecast' ? f.atRateMinor : null}
          title={title ?? w.sentence}
          words={{
            spent: interpolate(b.spentLabel, { amount: amount(f.spentMinor) }),
            earned: interpolate(b.earnedLabel, { amount: amount(f.earnedMinor) }),
            budget: interpolate(b.budgetLabel, { amount: amount(f.plannedMinor) }),
            forecast: f.case === 'forecast' && f.atRateMinor !== null ? interpolate(v.budgetForecast, { amount: amount(f.atRateMinor) }) : null,
            over: w.overBy ?? (f.spentMinor > f.plannedMinor ? interpolate(b.overBy, { amount: amount(f.spentMinor - f.plannedMinor) }) : null),
            summary,
          }}
          onSpent={onSpent}
        />
      ) : null}
      {[w.asBudgeted, w.rate, w.costsTo].some(Boolean) ? (
        <View style={{ gap: space[1] }}>
          {[w.asBudgeted, w.rate, w.costsTo].filter((x): x is string => !!x).map((line) => (
            <Text key={line} variant="footnote" tone="muted" tabular>
              {line}
            </Text>
          ))}
        </View>
      ) : null}
    </>
  );
  if (bare) {
    return (
      <View style={{ gap: space[3] }} testID={testID}>
        <Text variant="body" testID={testID ? `${testID}-sentence` : 'budget-sentence'}>
          {w.sentence}
        </Text>
        {body}
      </View>
    );
  }
  return (
    <VisualCard title={title ?? w.sentence} note={title ? w.sentence : undefined} testID={testID}>
      {body}
    </VisualCard>
  );
}
