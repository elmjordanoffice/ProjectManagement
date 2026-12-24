/**
 * The finish forecast's card and budget against work done's card (docs/reports-and-sponsor.md
 * sections 6.2, 6.3, 7.3 and 7.4): each titled with its answer, its visual beneath the title and its
 * sentence beneath the visual, with the method or the detail in plain words. With too little data
 * the card says what is missing, to the managers as an action and to everyone else as a fact, and
 * draws nothing misleading.
 */
import { useState } from 'react';
import { View } from 'react-native';
import {
  budgetWords,
  chancesLine,
  chancesMethod,
  flowReleaseForecastLines,
  formatDate,
  forecastMethod,
  forecastSentence,
  forecastTitle,
  interpolate,
  moneyText,
  pluralise,
  releaseChancesLine,
  releaseNameOf,
  releaseForecastLines,
  stretchDate,
  stretchRows,
  type FlowReleaseForWords,
  type ForecastReader,
} from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { VisualCard } from '../overview/TodayVisuals';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text } from '../ui';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import { BudgetBars, FinishForecast } from '../visuals';
import type { BudgetSummary, ForecastView } from './data';

/**
 * How the forecast is worked out, one tap away under the card, with the basis it rests on. On agile
 * work, one line per release comes first: at the points per sprint, or in continuous flow at the
 * items finished per week (docs/delivery-and-agile.md sections 14.4 and 17.3).
 */
export function ForecastMethod({ forecast, reader, open: startOpen = false, stretchesOpen = false }: { forecast: ForecastView; reader: ForecastReader; open?: boolean; stretchesOpen?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(startOpen);
  const method = forecastMethod(t.locale, forecast, forecast.calendar);
  const agile = forecast.agile;
  const releases = !agile ? [] : agile.method === 'flow' ? flowReleaseForecastLines(t.locale, agile.releases.filter((r): r is typeof r & FlowReleaseForWords => 'flow' in r)) : releaseForecastLines(t.locale, agile.releases);
  const chances = forecast.chances ? chancesMethod(t.locale, forecast.chances, forecast.key?.name ?? null, reader) : null;
  if (!method && releases.length === 0 && !chances) return null;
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
                <Text variant="body" weight="600" level={3}>
                  {method.earliest}
                </Text>{' '}
                {method.earliestBody}
              </Text>
              <Text variant="body">
                <Text variant="body" weight="600" level={3}>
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
          {chances && forecast.chances ? <ChancesMethod chances={forecast.chances} words={chances} stretchesOpen={stretchesOpen} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * One paragraph of the method: its bold title run into its words. On a phone the paragraphs are folded
 * under their titles, so the method is not a wall of text above the stretches (docs/foresight.md
 * section 3.4); each opens in place.
 */
function MethodPara({ title, body, testID }: { title: string; body: string; testID?: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (t.layout !== 'phone')
    return (
      <Text variant="body" testID={testID}>
        <Text variant="body" weight="600" level={4}>
          {title}
        </Text>{' '}
        {body}
      </Text>
    );
  return (
    <View style={{ gap: space[1] }} testID={testID}>
      <View {...domProps({ role: 'heading', 'aria-level': 4 })} style={{ alignItems: 'flex-start' }}>
        <Button label={title.replace(/\.$/, '')} variant="quiet" size="small" icon={open ? CaretUpIcon : CaretDownIcon} iconEnd aria-expanded={open} onPress={() => setOpen(!open)} />
      </View>
      {open ? <Text variant="body">{body}</Text> : null}
    </View>
  );
}

/**
 * "How the chances are worked out" (docs/foresight.md section 5.3), and "Show the {k} stretches": each
 * stretch's dates, the work done of the work owed in plain words, and the date it gives, newest first,
 * read the same by a screen reader as a list. While it is too early a stretch gives no date (section
 * 5.4): the gate holds back how many finish by the contract date, and the dates would tell it.
 */
function ChancesMethod({ chances, words, stretchesOpen }: { chances: NonNullable<ForecastView['chances']>; words: NonNullable<ReturnType<typeof chancesMethod>>; stretchesOpen: boolean }) {
  const t = useTheme();
  const [shown, setShown] = useState(stretchesOpen);
  const list = stretchRows(t.locale, chances);
  const w = t.m.foresight.list;
  return (
    <View style={{ gap: space[2] }} testID="forecast-chances-method">
      <Text variant="headline" level={3}>
        {words.title}
      </Text>
      <MethodPara title={words.stretchesTitle} body={words.stretchesBody} />
      <MethodPara title={words.replayTitle} body={words.replayBody} />
      <Text variant="body">{words.limits}</Text>
      <MethodPara title={words.criticalTitle} body={words.critical} testID="forecast-critical-pace" />
      {list.rows.length > 0 ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={shown ? w.hide : list.show} variant="quiet" size="small" icon={shown ? CaretUpIcon : CaretDownIcon} iconEnd aria-expanded={shown} onPress={() => setShown(!shown)} testID="forecast-stretches-toggle" />
        </View>
      ) : null}
      {shown ? (
        <View style={{ gap: space[1] }} testID="forecast-stretches" role="list" aria-label={w.caption}>
          <Text variant="caption" tone="muted">
            {w.caption}
          </Text>
          {list.rows.map((row, i) => (
            <View key={chances.stretches[i]!.to} role="listitem" aria-label={row.line} style={{ gap: 2, paddingVertical: space[1], borderBottomWidth: 1, borderBottomColor: t.c.line }}>
              <Text variant="body" weight="600" tabular>
                {row.dates}
              </Text>
              <Text variant="footnote" tabular>
                {row.share}
              </Text>
              {row.date ? (
                <Text variant="footnote" tone="muted" tabular>
                  {`${w.columns.date}: ${row.date}`}
                </Text>
              ) : null}
            </View>
          ))}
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
  const [method, setMethod] = useState<'shut' | 'open' | 'stretches'>('shut');
  const answer = forecastTitle(t.locale, forecast, reader);
  const sentence = forecastSentence(t.locale, forecast, reader);
  const chances = forecast.chances;
  // Its key date's milestone delivered and waiting for its party (E168), what is still said of when it finishes is that day.
  const chancesText = chances && !forecast.delivered ? chancesLine(t.locale, chances) : null;
  // A finished project draws no forecast: its finish is a fact, said in the title and the sentence.
  const drawn = forecast.earliest !== null && forecast.case !== 'finished' && !forecast.delivered;
  // With chances, the band runs from the earliest date to the slowest stretch's date (section 5.2).
  const spreadOn = chances?.case === 'chances';
  const dated = spreadOn ? chances.stretches.filter((s) => !s.beyond).map((s) => s.finish) : [];
  const latest = [forecast.latest, ...dated].filter((d): d is string => !!d).sort().at(-1) ?? forecast.latest;
  return (
    <VisualCard title={title ?? answer} note={title ? answer : undefined} testID={testID}>
      {drawn ? (
        <FinishForecast
          marks={{ today: forecast.today, earliest: forecast.earliest!, likely: forecast.likely, latest, contract: forecast.contract }}
          spread={
            spreadOn
              ? {
                  stretches: chances.stretches.map((s) => ({ finish: s.finish, beyond: s.beyond, label: interpolate(t.m.foresight.list.dot, { from: formatDate(t.locale, s.from, 'long'), to: formatDate(t.locale, s.to, 'long'), date: stretchDate(t.locale, s) }) })),
                  count: pluralise(t.locale, t.m.foresight.list.dots, chances.stretches.length),
                  slowest: chances.slowest && !chances.slowestBeyond ? interpolate(t.m.foresight.list.slowest, { date: formatDate(t.locale, chances.slowest, 'medium') }) : null,
                  beyondLabel: chances.slowestBeyond ? stretchDate(t.locale, { finish: chances.slowest!, beyond: true }) : null,
                  more: (n) => interpolate(t.m.foresight.list.more, { n }),
                  onStretch: () => setMethod('stretches'),
                }
              : undefined
          }
          title={answer}
          summary={chancesText ? `${sentence} ${chancesText}` : sentence}
          onLikely={forecast.case === 'range' ? () => setMethod('open') : undefined}
          onContract={onContract}
        />
      ) : null}
      <Text variant="body" testID={testID ? `${testID}-sentence` : undefined}>
        {sentence}
      </Text>
      {chancesText ? (
        <Text variant="body" testID={testID ? `${testID}-chances` : 'forecast-chances'}>
          {chancesText}
        </Text>
      ) : null}
      {(forecast.releaseChances ?? []).map((rc) => {
        const release = forecast.agile?.releases.find((r) => r.releaseId === rc.releaseId);
        const line = release ? releaseChancesLine(t.locale, rc, releaseNameOf(t.locale, { name: release.name, number: release.number })) : null;
        return line ? (
          <Text key={rc.releaseId} variant="body" testID={`forecast-release-chances-${release!.number}`}>
            {line}
          </Text>
        ) : null;
      })}
      <ForecastMethod key={method} forecast={forecast} reader={reader} open={method !== 'shut'} stretchesOpen={method === 'stretches'} />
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
            over: w.overBy,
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
