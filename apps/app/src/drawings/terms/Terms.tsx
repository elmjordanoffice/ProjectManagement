import { useCallback, useMemo, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { dayNumber, feeBar, isoOfDay, terms, TERMS_WIDE, type TermFacts, type TermsDrawn } from '@almodeer/charts';
import { axisMonth, briefName, contractPageWords, interpolate, isolate, ofHundred, ownDay, slipDay, slipDone, slipDue, slipLateness, slipSoBy, slipWords, type Locale } from '@almodeer/i18n';
import type { Day, Due } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { useSourceLine } from '../../kit/parts/Source';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing, type Label } from '../Drawing';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** A date the contract gives, by the name of what is due on it. */
export interface TermsDate {
  id: string;
  name: string;
  due: Due;
  met: boolean;
  /** The day it was met. */
  metOn?: Day | null;
  /** It was delivered on that day and waits for its party: neither done nor late, whatever today is. */
  delivered?: boolean;
  /** Said after a met date in the place of "done": what became of the share it releases. */
  after?: string | null;
  /** Its day is marked as one that opens the contract's own words (`onDate`). */
  proven?: boolean;
}

/** A share of the fee, and the date that releases it: null where the contract gives it no day. */
export interface TermsShare {
  id: string;
  /** Of a hundred. */
  percent: number;
  /** What releases it, in the contract's own words. */
  trigger: string;
  date: string | null;
  met?: boolean;
  /** What became of it. */
  after?: string | null;
}

export interface TermsProps {
  today: Day;
  /** In the order of their days. */
  dates: readonly TermsDate[];
  /** In the contract's own order. */
  shares: readonly TermsShare[];
}

/** What is pressed over a date: it takes the place it is given, and says the date itself. */
export type OnDate = (date: TermsDate, place: ViewStyle) => ReactNode;

type Piece = { is: 'day' | 'foot' | 'longest'; i: number } | { is: 'word'; of: string; strong?: boolean } | { is: 'gap' } | { is: 'month'; on: number; year: boolean };
/** Its words, a day with its month being one of them. */
const wordsIn = (said: string): string[] => said.split(/[^\S\u00a0]+/u).filter(Boolean);

/** How late a date is that was missed: from its later day, while the contract gives two. */
const daysLate = (due: Due, today: Day) => Math.max(0, dayNumber(today) - dayNumber(due.or && due.or > due.on ? due.or : due.on));

/** How many days after the contract's own day it was met, or before it: none within its two days, or on a day off and the working day before it. */
function metApart({ due, met, metOn }: TermsDate): number {
  if (!met || !metOn) return 0;
  const days = [due.on, ownDay(due), due.or ?? due.on].map(dayNumber);
  const on = dayNumber(metOn);
  return Math.max(0, on - Math.max(...days)) || Math.min(0, on - Math.min(...days));
}

/** What is said of a date that was met: the day it was, where that isn't the contract's, then what became of the share it releases. */
function metWords(at: { locale: Locale; today: Day }, d: TermsDate): string {
  const w = contractPageWords(at.locale).dates;
  const apart = metApart(d);
  const on = apart && d.metOn ? interpolate(w.met, { date: slipDay(at, d.metOn, true), late: slipDone(at.locale, apart) }) : null;
  return [on, d.after].filter(Boolean).join(at.locale === 'ar' ? '، ' : ', ') || w.done;
}

/** The same for a date on the line: nothing once it was met, or while what it is for waits for its party. */
const lateOf = (d: TermsDate, today: Day) => (d.met || d.delivered ? 0 : daysLate(d.due, today));

const factsOf = ({ today, dates, shares }: TermsProps): TermFacts => ({
  today: dayNumber(today),
  dates: dates.map((d) => ({ on: dayNumber(ownDay(d.due)), or: d.due.or ? dayNumber(d.due.or) : null, met: d.met, ...(metApart(d) && d.metOn ? { metOn: dayNumber(d.metOn) } : {}), delivered: d.delivered ?? false })),
  shares: shares.map((s) => {
    const at = dates.findIndex((d) => d.id === s.date);
    return { part: s.percent, date: at < 0 ? null : at, ...(s.met === undefined ? {} : { met: s.met }) };
  }),
});

/** The whole of it, for someone who can't see it: every date, then every share with what releases it. */
function termsSaid(locale: Locale, { today, dates, shares }: TermsProps): string {
  const w = contractPageWords(locale).dates;
  const at = { locale, today };
  const said = dates.map((d) => {
    const date = slipDue(at, d.due);
    const late = lateOf(d, today);
    if (late > 0) return interpolate(w.saidLate, { date, name: d.name, late: slipLateness(locale, late) });
    return interpolate(w.said, { date, name: d.name }) + (d.met ? ` (${metWords(at, d)})` : d.delivered ? ` (${w.delivered})` : '');
  });
  const fee = shares.map((s) => interpolate(w.share, { percent: ofHundred(locale, s.percent), trigger: s.trigger }));
  return [...said, ...fee].join(locale === 'ar' ? '، ' : ', ');
}

/**
 * What was signed, on one line: the contract's dates over it and the fee under it, each share joined to the date that
 * releases it (docs/ui/pages/roles.md section 17). With no room for the names beside each other the bar stands alone,
 * and its shares are named in rows under it, each with its day; where the contract gives no share, its dates are the rows.
 */
export function Terms({ onDate, ...props }: TermsProps & { onDate?: OnDate }) {
  const key = JSON.stringify([props.today, props.dates, props.shares]);
  const facts = useMemo(() => {
    const [today, dates, shares] = JSON.parse(key) as [Day, TermsDate[], TermsShare[]];
    return { today, dates, shares };
  }, [key]);
  const { locale, scale } = useLook();
  const lay = useCallback(
    (room: PenRoom, pen: Pen<Piece>): { narrow: true; width: number } | ({ narrow: false; of: TermsProps } & TermsDrawn) => {
      if (room.width < TERMS_WIDE * room.scale) return { narrow: true, width: room.width };
      return {
        narrow: false,
        of: facts,
        ...terms(factsOf(facts), {
          width: room.width,
          scale: room.scale,
          line: room.lines.note,
          space: pen.width({ is: 'gap' }),
          day: (i) => pen.width({ is: 'day', i }),
          name: (i) => underOf(locale, facts, i).map(({ words, strong }) => words.map((of) => pen.width({ is: 'word', of, ...(strong && { strong }) }))),
          foot: (i, w) => pen.height({ is: 'foot', i }, w),
          word: (i) => pen.width({ is: 'longest', i }),
          month: (on, year) => pen.width({ is: 'month', on, year }),
        }),
      };
    },
    [facts, locale],
  );
  const write = useCallback((piece: Piece) => <TermsWords piece={piece} of={facts} />, [facts]);
  const { onSize, laid, unseen } = useLaid(lay, write, key);
  const said = termsSaid(locale, facts);
  return (
    <Measured onSize={onSize}>
      {laid === null ? null : laid.narrow ? (
        <Standing of={facts} said={said} onDate={onDate} />
      ) : (
        <Drawing said={said} draw={() => ({ height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: labelsOf(laid, laid.of, locale, scale), press: onDate ? laid.names.map((name) => <Spot key={laid.of.dates[name.i]!.id} at={name} date={laid.of.dates[name.i]!} onDate={onDate} />) : null })} />
      )}
      {unseen}
    </Measured>
  );
}

/** What stands under a date, each thing on a line of its own: what is due then, and how that stands. */
function underOf(locale: Locale, { dates, today }: TermsProps, i: number): { words: string[]; strong?: boolean; tone: 'ink' | 'mute' | 'lateInk' }[] {
  const w = contractPageWords(locale).dates;
  const date = dates[i]!;
  const late = lateOf(date, today);
  const stands = late > 0 ? slipLateness(locale, late) : date.met ? metWords({ locale, today }, date) : date.delivered ? w.delivered : date.due.off ? slipSoBy({ locale, today }, date.due.off, true) : null;
  return [
    { words: wordsIn(briefName(date.name) || date.name), tone: 'ink' as const },
    ...(stands ? [{ words: wordsIn(stands), tone: late > 0 ? ('lateInk' as const) : ('mute' as const), ...(late > 0 && { strong: true }) }] : []),
  ];
}

/** The whole of a date's words is pressed, and a little round them. */
function Spot({ at, date, onDate }: { at: TermsDrawn['names'][number]; date: TermsDate; onDate: OnDate }) {
  return onDate(date, { position: 'absolute', start: (at.end ? at.s - at.w : at.s) - 4, top: at.y - 2, width: at.w + 8, height: at.h + 4 });
}

function labelsOf(laid: TermsDrawn, facts: TermsProps, locale: Locale, scale: number): Label[] {
  const words = (piece: Piece) => <TermsWords piece={piece} of={facts} />;
  const under = (i: number, lines: TermsDrawn['names'][number]['lines']) => {
    const all = underOf(locale, facts, i);
    return lines.flatMap((broken, n) =>
      broken.map(([from, to]) => (
        <Words key={`${n}:${from}`} as="note" weight={all[n]!.strong ? '600' : undefined} tone={all[n]!.tone} piece>
          {isolate(all[n]!.words.slice(from, to).join(' '))}
        </Words>
      )),
    );
  };
  return [
    ...laid.names.map(
      ({ i, s, y, w, end, lines }): Label => ({
        key: `name:${facts.dates[i]!.id}`, s, y, w: w + 8, a: end ? 'end' : 'start', silent: true,
        words: (
          <View style={{ alignItems: end ? 'flex-end' : 'flex-start' }}>
            {words({ is: 'day', i })}
            {under(i, lines)}
          </View>
        ),
      }),
    ),
    ...laid.months.map(({ on, s, y, year }): Label => ({ key: `month:${on}`, s, y, w: 90 * scale, silent: true, words: words({ is: 'month', on, year }) })),
    ...(laid.today ? [{ key: 'today', ...laid.today, w: 90 * scale, silent: true, words: <Today /> }] : []),
    ...laid.shares.map(
      ({ i, s, y, w, met }): Label => ({
        key: `share:${facts.shares[i]!.id}`, s, y, w, a: 'mid', mid: true, bare: true, silent: true,
        words: <Percent of={facts.shares[i]!.percent} tone={met ? 'paper' : 'ink'} />,
      }),
    ),
    ...laid.feet.map(({ i, s, y, w }): Label => ({ key: `foot:${facts.shares[i]!.id}`, s, y, w, a: 'mid', silent: true, words: words({ is: 'foot', i }) })),
  ];
}

function Percent({ of, tone }: { of: number; tone: 'ink' | 'paper' }) {
  const { locale } = useLook();
  return (
    <Words as="title" tone={tone} figures piece>
      {ofHundred(locale, of)}
    </Words>
  );
}

function Today() {
  const { locale } = useLook();
  return (
    <Words as="small" weight="600" tone="today" piece>
      {slipWords(locale).today}
    </Words>
  );
}

function TermsWords({ piece, of }: { piece: Piece; of: TermsProps }) {
  const { locale } = useLook();
  const line = useSourceLine();
  if (piece.is === 'month') {
    return (
      <Words as="small" tone="mute" piece>
        {axisMonth(locale, isoOfDay(piece.on), piece.year)}
      </Words>
    );
  }
  if (piece.is === 'foot') {
    return (
      <Words as="note" tone="mute" align="center" balance>
        {of.shares[piece.i]!.trigger}
      </Words>
    );
  }
  if (piece.is === 'longest') {
    // Each of its words on a line of its own, for the width of the longest.
    return (
      <Words as="note" tone="mute">
        {of.shares[piece.i]!.trigger.split(/\s+/).join('\n')}
      </Words>
    );
  }
  if (piece.is !== 'day') {
    return (
      <Words as="note" weight={piece.is === 'word' && piece.strong ? '600' : undefined} piece>
        {piece.is === 'word' ? piece.of : '\u00a0'}
      </Words>
    );
  }
  const date = of.dates[piece.i]!;
  return (
    <Words as="note" weight="600" piece style={date.proven ? line : null}>
      {date.due.off ? slipDay({ locale, today: of.today }, date.due.off.on, true) : slipDue({ locale, today: of.today }, date.due, true)}
    </Words>
  );
}

/** The bar alone, and its shares in rows under it: the share, what releases it, and the day that does. With no share the dates themselves are the rows. */
function Standing({ of, said, onDate }: { of: TermsProps; said: string; onDate: OnDate | undefined }) {
  const { locale } = useLook();
  const facts = factsOf(of);
  const w = contractPageWords(locale).dates;
  const line = useSourceLine();
  const dayOf = (date: TermsDate) => <Words style={date.proven ? line : null}>{slipDue({ locale, today: of.today }, date.due, true)}</Words>;
  const lateness = (late: number) => (
    <Words weight="600" tone="lateInk">
      {slipLateness(locale, late)}
    </Words>
  );
  if (!of.shares.length) {
    return (
      <View role="list" style={{ rowGap: 12 }}>
        {of.dates.map((date) => {
          const late = lateOf(date, of.today);
          const { off } = date.due;
          const stands = late > 0 ? lateness(late) : date.met ? metWords({ locale, today: of.today }, date) : date.delivered ? w.delivered : off ? slipSoBy({ locale, today: of.today }, off, true) : null;
          return (
            <OneRow key={date.id} first={off && !date.met && !date.delivered && !late ? <Words style={date.proven ? line : null}>{slipDay({ locale, today: of.today }, off.on, true)}</Words> : dayOf(date)} over={onDate?.(date, { position: 'absolute', top: -12, bottom: -12, start: -6, end: -6 })} words={date.name}>
              {stands ? (
                <Words as="note" tone="mute">
                  {stands}
                </Words>
              ) : null}
            </OneRow>
          );
        })}
      </View>
    );
  }
  return (
    <View style={{ rowGap: 16 }}>
      <Drawing said={said} draw={({ width }) => ({ height: 32, under: <Shapes of={feeBar(facts, width, 1, 30).shapes} />, labels: [] })} />
      <View role="list" style={{ rowGap: 12 }}>
        {of.shares.map((share, i) => {
          const date = of.dates.find((d) => d.id === share.date) ?? null;
          const met = share.met ?? date?.met ?? false;
          const late = date && !met ? lateOf(date, of.today) : 0;
          return (
            <OneRow key={share.id} first={ofHundred(locale, facts.shares[i]!.part)} words={share.trigger}>
              {met ? (
                <Words as="note" tone="mute">
                  {date?.met ? metWords({ locale, today: of.today }, { ...date, after: share.after ?? date.after }) : (share.after ?? w.done)}
                </Words>
              ) : date ? (
                <View style={{ flexShrink: 1 }}>
                  <Words as="note" tone="mute">
                    {dayOf(date)}
                    {late > 0 ? (
                      <>
                        {' · '}
                        {lateness(late)}
                      </>
                    ) : date.delivered ? (
                      ` · ${w.delivered}`
                    ) : null}
                  </Words>
                  {onDate?.(date, { position: 'absolute', top: -12, bottom: -12, start: -6, end: -6 })}
                </View>
              ) : (
                <Words as="note" tone="mute">
                  {share.after ?? w.noDate}
                </Words>
              )}
            </OneRow>
          );
        })}
      </View>
    </View>
  );
}

/** One row of it: the share or the day it begins with, its words, and how it stands at their end. */
function OneRow({ first, over, words, children }: { first: ReactNode; /** What is pressed over what it begins with. */ over?: ReactNode; words: string; children: ReactNode }) {
  const { scale } = useLook();
  return (
    <View role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 }}>
      <View style={{ flexShrink: 0, minWidth: 52 * scale }}>
        <Words weight="600" figures piece>
          {first}
        </Words>
        {over}
      </View>
      {/* Under what it begins with, where its longest word has no room beside it. */}
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130 * scale, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 }}>
        <Words style={{ flexShrink: 1 }}>{words}</Words>
        {children}
      </View>
    </View>
  );
}
