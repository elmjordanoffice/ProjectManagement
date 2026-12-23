import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { dayNumber, feeBar, isoOfDay, terms, TERMS_WIDE, type TermFacts, type TermsDrawn } from '@almodeer/charts';
import { contractPageWords, formatDate, interpolate, ofHundred, pluralise, slipDue, slipWords, type Locale } from '@almodeer/i18n';
import type { Day, Due } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing, type Label } from '../Drawing';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** A date the contract gives, by the name of what is due on it. */
export interface TermsDate {
  id: string;
  name: string;
  due: Due;
  met: boolean;
  /** It was delivered on that day and waits for its party: neither done nor late, whatever today is. */
  delivered?: boolean;
  /** Said after a met date in the place of "done": what became of the share it releases. */
  after?: string | null;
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

type Piece = { is: 'name' | 'foot'; i: number } | { is: 'month'; on: number };

/** A name longer than a line can hold beside the others ends at a word. The list and the words read out have the whole of it. */
const FLAG = 48;
const onFlag = (name: string): string => (name.length <= FLAG ? name : `${name.slice(0, FLAG).replace(/\s+\S*$/, '')}…`);

/** How late a date is that was missed: from its later day, while the contract gives two. */
const daysLate = (due: Due, today: Day) => Math.max(0, dayNumber(today) - dayNumber(due.or && due.or > due.on ? due.or : due.on));

/** The same for a date on the line: nothing once it was met, or while what it is for waits for its party. */
const lateOf = (d: TermsDate, today: Day) => (d.met || d.delivered ? 0 : daysLate(d.due, today));

const factsOf = ({ today, dates, shares }: TermsProps): TermFacts => ({
  today: dayNumber(today),
  dates: dates.map((d) => ({ on: dayNumber(d.due.on), or: d.due.or ? dayNumber(d.due.or) : null, met: d.met, delivered: d.delivered ?? false })),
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
    if (late > 0) return interpolate(w.saidLate, { date, name: d.name, late: pluralise(locale, w.late, late) });
    return interpolate(w.said, { date, name: d.name }) + (d.met ? ` (${d.after ?? w.done})` : d.delivered ? ` (${w.delivered})` : '');
  });
  const fee = shares.map((s) => interpolate(w.share, { percent: ofHundred(locale, s.percent), trigger: s.trigger }));
  return [...said, ...fee].join(locale === 'ar' ? '، ' : ', ');
}

/**
 * What was signed, on one line: the contract's dates over it and the fee under it, each share joined to the date that
 * releases it (docs/ui/pages/roles.md section 17). With no room for the names beside each other the bar stands alone,
 * and its shares are named in rows under it, each with its day.
 */
export function Terms(props: TermsProps) {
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
          name: (i) => pen.width({ is: 'name', i }),
          foot: (i, w) => pen.height({ is: 'foot', i }, w),
          month: pen.width({ is: 'month', on: dayNumber(facts.today) }),
        }),
      };
    },
    [facts],
  );
  const write = useCallback((piece: Piece) => <TermsWords piece={piece} of={facts} />, [facts]);
  const { onLayout, laid, unseen } = useLaid(lay, write, key);
  const said = termsSaid(locale, facts);
  return (
    <View onLayout={onLayout}>
      {laid === null ? null : laid.narrow ? (
        <Standing of={facts} said={said} />
      ) : (
        <Drawing said={said} draw={() => ({ height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: labelsOf(laid, laid.of, scale) })} />
      )}
      {unseen}
    </View>
  );
}

function labelsOf(laid: TermsDrawn, facts: TermsProps, scale: number): Label[] {
  const words = (piece: Piece) => <TermsWords piece={piece} of={facts} />;
  return [
    ...laid.names.map(({ i, s, y, w, end }): Label => ({ key: `name:${facts.dates[i]!.id}`, s, y, w, a: end ? 'end' : 'start', silent: true, words: words({ is: 'name', i }) })),
    ...laid.months.map(({ on, s, y }): Label => ({ key: `month:${on}`, s, y, w: 90 * scale, silent: true, words: words({ is: 'month', on }) })),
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
  const w = contractPageWords(locale).dates;
  if (piece.is === 'month') {
    return (
      <Words as="small" tone="mute" piece>
        {formatDate(locale, isoOfDay(piece.on), 'month')}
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
  const date = of.dates[piece.i]!;
  const late = lateOf(date, of.today);
  return (
    <Words as="note" weight="500" piece>
      <Words weight="600">{slipDue({ locale, today: of.today }, date.due, true)}</Words>
      {` ${onFlag(date.name)}`}
      {late > 0 ? (
        <>
          {' '}
          <Words weight="600" tone="lateInk">
            {pluralise(locale, w.late, late)}
          </Words>
        </>
      ) : date.met || date.delivered ? (
        <>
          {' '}
          <Words weight="400" tone="mute">
            {date.met ? (date.after ?? w.done) : w.delivered}
          </Words>
        </>
      ) : null}
    </Words>
  );
}

/** The bar alone, and its shares in rows under it: the share, what releases it, and the day that does. */
function Standing({ of, said }: { of: TermsProps; said: string }) {
  const { locale, scale } = useLook();
  const facts = factsOf(of);
  const w = contractPageWords(locale).dates;
  return (
    <View style={{ rowGap: 16 }}>
      {of.shares.length ? <Drawing said={said} draw={({ width }) => ({ height: 32, under: <Shapes of={feeBar(facts, width, 1, 30).shapes} />, labels: [] })} /> : null}
      <View role="list" style={{ rowGap: 12 }}>
        {of.shares.map((share, i) => {
          const date = of.dates.find((d) => d.id === share.date) ?? null;
          const met = share.met ?? date?.met ?? false;
          const late = date && !met ? lateOf(date, of.today) : 0;
          return (
            <View key={share.id} role="listitem" style={{ flexDirection: 'row', columnGap: 14 }}>
              <Words weight="600" figures piece style={{ flexShrink: 0, minWidth: 52 * scale }}>
                {ofHundred(locale, facts.shares[i]!.part)}
              </Words>
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 }}>
                <Words style={{ flexShrink: 1 }}>{share.trigger}</Words>
                {met ? (
                  <Words as="note" tone="mute">
                    {share.after ?? date?.after ?? w.done}
                  </Words>
                ) : date ? (
                  <Words as="note" tone="mute">
                    <Words>{slipDue({ locale, today: of.today }, date.due, true)}</Words>
                    {late > 0 ? (
                      <>
                        {' · '}
                        <Words weight="600" tone="lateInk">
                          {pluralise(locale, w.late, late)}
                        </Words>
                      </>
                    ) : date.delivered ? (
                      ` · ${w.delivered}`
                    ) : null}
                  </Words>
                ) : (
                  <Words as="note" tone="mute">
                    {share.after ?? w.noDate}
                  </Words>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
