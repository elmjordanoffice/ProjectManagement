import type { ReactNode } from 'react';
import { View } from 'react-native';
import { bothDays, deliveryWords, dueDays, finishedText, formatDate, ownDay, slipNoDay, slipWords } from '@almodeer/i18n';
import { LeadLine, Loading, Tile, useLook, Words, type Due } from '../../kit';
import { useDayPage } from '../day';
import type { GoLive } from '../standing';
import type { CalmDate, Horizon } from './horizon';
import { Sky, type SkyDay } from './Sky';

/** What the page says when nothing needs the reader. */
export interface CalmOf {
  line: Horizon;
  dates: readonly CalmDate[];
  /** The next one, with whose it is where two sides have dates. */
  next: { due: Due; name: string; note?: string; /** First agreed and not in the contract, in the words that say so. */ agreed?: string; /** Whose date it is said to be: the contract's, unless the reader can't read there that it is. */ whose?: 'yours' | 'next' } | null;
  goLive: GoLive | null;
  /** Whether go-live's day is said to be the contract's: not to a reader who can't read it there. */
  named?: boolean;
  /** Whether a date that passed without being met is said to have passed: never to the client, who answers for none of it. */
  ours: boolean;
}

/** Over the line and under it. */
const HIGH = { phone: { over: 214, under: 56 }, wide: { over: 250, under: 68 } } as const;

/**
 * The page when nothing needs the reader: the project's own line from its first day to go-live, like a horizon with today rising on
 * it, the next date it comes to, and when it goes live.
 */
export function Calm({ of }: { of: CalmOf }) {
  const { layout } = useLook();
  const { hand } = useDayPage();
  const phone = layout === 'phone';
  const { next, goLive } = of;
  const lands = <Lands of={goLive} leads={!next} named={of.named !== false} />;
  return (
    <Tile size="full">
      <OverDays of={of}>
        <View style={{ flexDirection: phone ? 'column' : 'row', justifyContent: 'space-between', gap: phone ? 0 : 40 }}>
          {next ? (
            <View style={{ flexShrink: 1, gap: 10 }}>
              <LeadLine {...hand.calmUntil(ownDay(next.due), next.whose)} />
              <View>
                <Words weight="600" record="longer">
                  {next.name}
                </Words>
                <NextDay of={next} />
              </View>
            </View>
          ) : null}
          {phone && next ? null : lands}
        </View>
      </OverDays>
      {phone && next ? <View style={{ marginTop: 4 }}>{lands}</View> : null}
    </Tile>
  );
}

function NextDay({ of: { due, note, agreed } }: { of: NonNullable<CalmOf['next']> }) {
  const { locale } = useLook();
  const { say } = useDayPage();
  return (
    <Words as="note" tone="mute">
      {[agreed ?? dueDays(locale, due, say.date), note].filter(Boolean).join(' · ')}
    </Words>
  );
}

/** The same while what it stands on is on its way. */
export function CalmComes() {
  const { layout } = useLook();
  const { over, under } = HIGH[layout === 'phone' ? 'phone' : 'wide'];
  return (
    <Tile size="full">
      <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: over + under - 80 }]} />
    </Tile>
  );
}

/** When it goes live, and what that rests on. `leads`: there is no next date, so this is what the tile says. */
function Lands({ of, leads, named }: { of: GoLive | null; leads: boolean; named: boolean }) {
  const { layout, locale } = useLook();
  const { hand, say, today } = useDayPage();
  if (!of) return null;
  const start = leads || layout === 'phone';
  const align = start ? undefined : 'end';
  const off = of.is === 'lands' && of.days ? say.daysOff(of.days) : null;
  const { on, note } =
    of.is === 'live'
      ? { on: finishedText(locale, of.on, of.days), note: null }
      : of.is === 'delivered'
        ? { on: deliveryWords(locale, today, of.delivered).on, note: deliveryWords(locale, today, of.delivered).waits }
        : of.is === 'asked'
          ? { on: dueDays(locale, { on: of.contract, off: of.off }, say.date), note: of.unlinked ? slipNoDay(locale, of) : named ? hand.calm.basis : null }
          : { on: say.date(of.on), note: slipWords(locale).basis[of.basis] };
  return (
    <View style={{ alignItems: start ? 'flex-start' : 'flex-end', paddingTop: start ? 0 : 6, flexShrink: 1, maxWidth: 360 }}>
      <Words as={leads ? 'name' : 'note'} heading={leads ? 2 : undefined} tone={leads ? undefined : 'mute'}>
        {say.tiles.goLive}
      </Words>
      <Words as="title" align={align}>
        {on}
      </Words>
      {off || note ? (
        <Words as="note" tone="mute" align={align}>
          {off ? (
            <Words weight="600" tone={of.is === 'lands' && of.days! > 0 ? 'lateInk' : 'ink'}>
              {`${off.value} ${off.words}`}
            </Words>
          ) : null}
          {off ? ' ' : ''}
          {note}
        </Words>
      ) : null}
    </View>
  );
}

/** The project's line with the next date, go-live and every other date on it. */
function OverDays({ of: { line, dates, next, ours }, children }: { of: CalmOf; children: ReactNode }) {
  const { layout, locale } = useLook();
  const { hand } = useDayPage();
  const { contract, ends } = line;
  const late = ends > contract;
  const short = (on: string) => formatDate(locale, on, 'short');
  const both = (on: string, or: string | null | undefined) => bothDays(locale, on, or, { day: short });
  const days: SkyDay[] = [
    ...(next ? [{ id: 'next', on: ownDay(next.due), words: both(ownDay(next.due), next.due.or), tone: 'ink' as const }] : []),
    ...(late ? [{ id: 'ends', on: ends, words: short(ends), tone: 'lateInk' as const }] : []),
    { id: 'contract', on: contract, words: late ? hand.calmContract(short(contract)) : short(contract), tone: late ? 'mute' : 'ink' },
    ...dates.map((d) => ({ id: d.id, on: d.on, words: both(d.on, d.or), tone: 'mute' as const })),
  ];
  return (
    <Sky line={line} said={hand.calmSaid(line.first, line.last, dates)} days={days} large={[...(next ? [ownDay(next.due)] : []), contract]} ours={ours} high={HIGH[layout === 'phone' ? 'phone' : 'wide']}>
      {children}
    </Sky>
  );
}
