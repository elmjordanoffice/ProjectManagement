import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { budgetAmounts, budgetDay, budgetSums, interpolate, reportHomeWords, slipDay, slipShare, slipWords, type HealthAt } from '@almodeer/i18n';
import { Post } from '../drawings';
import type { Lane } from '../drawings/slip/contract';
import { finishOf } from '../health/compose';
import type { HealthSeen } from '../health/contract';
import { Dated } from '../health/Finish';
import { Bits } from '../health/Bits';
import { Act, LeadFoot, LeadLine, Third, Tile, TileActs, useLook, Words } from '../kit';
import type { StatusView } from '../status/data';
import { HowWeKnow } from '../status/HowWeKnow';
import { workingSaid } from '../status/words';
import { landedSaid, landsSaid, type Budget } from './compose';

export interface AgainstProps {
  status: StatusView;
  lanes: readonly Lane[];
  budget: Budget | null;
  /** The contract's date as the project was started with it, for whoever reads the forecast: it is said for as long as nothing can be drawn. */
  written?: string | null;
  /** The sums behind the drawing, for whoever is given what they are made of. */
  sums?: ReactNode;
  /** What was said of the status is between the managers, the team and the sponsor. */
  talk?: boolean;
  /** The page's own actions, before how it is known. */
  children?: ReactNode;
}

/**
 * The page's dark tile: time, money and work against what was promised, as one drawing.
 */
export function Against({ status, lanes, budget, written = null, sums, talk = true, children }: AgainstProps) {
  const { layout, locale } = useLook();
  const { today } = status;
  const [open, setOpen] = useState(false);
  const w = reportHomeWords(locale);
  // On a phone the line and the actions stand before the drawing, or the tab bar would cover them.
  const phone = layout === 'phone';
  const landed = landedSaid({ locale, today }, status.forecast);
  const line = landed ?? (lanes.length ? (phone ? landsSaid(locale, lanes) : null) : written ? interpolate(w.written, { date: slipDay({ locale, today }, written) }) : w.undated);
  // Alone in its row it is underlined words, which start on the tile's edge as everything over them does.
  const alone = !children || (phone && lanes.length > 0);
  const How = alone ? Act : Third;
  const how = <How onPress={() => setOpen(true)}>{workingSaid(locale, status)}</How>;
  const drawn = lanes.length ? (
    <View style={{ marginTop: line ? 18 : 0 }}>
      <Post lanes={lanes} />
    </View>
  ) : landed ? null : (
    <Words tone="mute" style={{ marginTop: 10 }}>
      {written ? w.writtenNote : w.undatedNote}
    </Words>
  );
  return (
    <>
      <Tile tone="lead" size="full">
        {line ? <LeadLine words={line} /> : null}
        {phone && lanes.length ? (
          <>
            {children ? <LeadFoot>{children}</LeadFoot> : null}
            {drawn}
            <TileActs>{how}</TileActs>
          </>
        ) : (
          <>
            {drawn}
            <LeadFoot>
              {children}
              {how}
            </LeadFoot>
          </>
        )}
      </Tile>
      <HowWeKnow open={open} onClose={() => setOpen(false)} view={status} budget={budget} first={sums} talk={talk} />
    </>
  );
}

/** The sums behind the drawing's figures, each with what it is made of, so that a person can work them out again. */
export function Sums({ at, seen }: { at: HealthAt; seen: HealthSeen }) {
  const { locale } = useLook();
  const { sums: w } = reportHomeWords(locale);
  const { lanes } = slipWords(locale).post;
  const { pace } = finishOf(at, seen);
  const f = seen.budget?.forecast;
  const digits = seen.budget?.money.digits ?? 0;
  const { pace: atRate, plan } = f ? budgetSums(locale, f, digits) : { pace: null, plan: null };
  const cost = f?.case === 'forecast' ? (atRate ?? plan) : null;
  const write = f && budgetAmounts(locale, digits, [f.plannedMinor, f.earnedMinor]);
  if (!pace?.sum && !cost) return null;
  return (
    <View style={{ gap: 14 }}>
      <Words weight="600" heading={3}>
        {w.title}
      </Words>
      {pace?.sum ? (
        <Dated name={lanes.time} sum={pace.sum}>
          <Bits of={pace.told} />
        </Dated>
      ) : null}
      {cost && f?.costsTo ? (
        <Dated name={lanes.money} sum={{ terms: cost.parts.join(' '), comes: cost.comes }}>
          {interpolate(atRate ? w.pace : w.plan, { date: budgetDay(locale, f.costsTo, at.today) })}
        </Dated>
      ) : null}
      {cost && f && write ? (
        <Dated name={lanes.work} sum={{ terms: `${write(f.earnedMinor)} ÷ ${write(f.plannedMinor)}`, comes: slipShare(locale, f.earnedShare ?? 0) }}>
          {w.work}
        </Dated>
      ) : null}
    </View>
  );
}
