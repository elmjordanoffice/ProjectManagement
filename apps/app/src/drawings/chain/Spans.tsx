import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, isoOfDay, layCountdown, layHowFar, layTwoWaits } from '@almodeer/charts';
import { formOf } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { CountdownProps, HowFarProps, TwoWaitsProps } from './contract';
import { placed, useChainWords, useWorkRoom } from './shared';

/** Between some words and their source: a space, which grows with them. */
const GAP = 4;

/** The days left over what it took last time, on one scale, each with its source after its words. */
export function TwoWaits({ items }: TwoWaitsProps) {
  const { locale, scale } = useLook();
  const roomOf = useWorkRoom();
  const byId = new Map(items.map((item) => [item.id, item]));
  const words = (key: string): ReactNode => {
    const { long, words: rest, source, more } = byId.get(key.replace(/:more$/, ''))!;
    if (key.endsWith(':more'))
      return (
        <Words as="small" weight="600" piece>
          {more!.words}
        </Words>
      );
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: GAP * scale }}>
        <Words as="note">
          <Words weight="600">{long}</Words>
          {` ${rest}`}
        </Words>
        {source}
      </View>
    );
  };
  return (
    <Drawing
      said={items.map((item) => `${item.long} ${item.words}${item.more ? `${locale === 'ar' ? '، ' : ', '}${item.more.words}` : ''}`).join('. ')}
      draw={(room) => {
        const laid = layTwoWaits(
          roomOf(room),
          items.map(({ id, days, past, more }) => ({ id, days, past: !!past, ...(more ? { more: more.days } : null) })),
        );
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words) };
      }}
    />
  );
}

/** A tick a day from today to a date, days off lowest. */
export function Countdown({ today, until, calendar, notes, named }: CountdownProps) {
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const from = dayNumber(today);
  const to = dayNumber(until);
  return (
    <Drawing
      said={say.countdownSaid(to - from, until, notes)}
      draw={(room) => {
        const laid = layCountdown(roomOf(room), { today: from, until: to, isOff: (day) => !calendar.isWorkday(isoOfDay(day)), notes: notes.map((n) => dayNumber(n.on)), named });
        const short = formOf('countdown', room.width, room.scale) === 0;
        const words = (key: string): ReactNode => {
          const [kind, at = ''] = key.split(':');
          const note = notes[Number(at)];
          if (kind === 'today')
            return (
              <Words as="note" weight="600" tone="today" piece>
                {say.today}
              </Words>
            );
          if (kind === 'day') return <Figure of={Number(at)} />;
          if (kind === 'on' && note)
            return (
              <Words as="note" weight="600" piece>
                {say.date(note.on, short)}
              </Words>
            );
          return (
            note && (
              <Words as="note" tone="mute" align="center" piece={named}>
                {note.words}
              </Words>
            )
          );
        };
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words) };
      }}
    />
  );
}

/** A day's own number, under its tick. */
export function Figure({ of }: { of: number }) {
  return (
    <Words as="small" tone="mute" figures piece>
      {Number(isoOfDay(of).slice(8))}
    </Words>
  );
}

/** A red tick a day from a date in the contract to where it lands. */
export function HowFar({ today, rows }: HowFarProps) {
  const { scale } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const past = (r: (typeof rows)[number], on: string) => say.stands(dayNumber(on) - dayNumber(r.due));

  const words = (key: string): ReactNode => {
    const at = key.indexOf(':');
    const kind = key.slice(0, at);
    const r = byId.get(key.slice(at + 1))!;
    const [one, two] = r.lands;
    if (kind === 'due') {
      const source = typeof r.source === 'string' ? <Quiet>{r.source}</Quiet> : r.source;
      return (
        <View style={two ? { alignItems: 'flex-start' } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: GAP * scale }}>
          <Words as="note" weight="600" piece>
            {say.date(r.due)}
          </Words>
          {source}
        </View>
      );
    }
    if (!one) return null;
    if (kind === 'by') {
      const stands = past(r, one.on);
      return (
        <Words as="note" weight="600" tone={stands.late ? 'lateInk' : 'ink'} piece>
          {stands.words}
        </Words>
      );
    }
    const land = kind === 'tried' ? two! : one;
    const stands = past(r, land.on);
    // An early landing stands before its date, so its words start under its own mark.
    const early = !two && one.on < r.due;
    const side = early ? 'start' : 'end';
    const moved = kind === 'tried' ? dayNumber(land.on) - dayNumber(one.on) : 0;
    return (
      <View style={{ alignItems: side === 'end' ? 'flex-end' : 'flex-start' }}>
        <Words as="note" align={side} tone={stands.late ? 'lateInk' : 'mute'}>
          <Words weight="600" tone={r.goLive && stands.late ? 'lateInk' : 'ink'} piece>
            {say.date(land.on)}
          </Words>
          {/* One landing alone has how late it is under its own date in the contract. */}
          {two || early ? (early ? say.comma : ' ') : null}
          {two || early ? <Words piece>{stands.words}</Words> : null}
        </Words>
        <Quiet align={side}>{moved === 0 ? land.words : [say.moved(moved), land.words].filter(Boolean).join(say.comma)}</Quiet>
      </View>
    );
  };

  return (
    <Drawing
      said={say.farSaid(rows.map((r) => ({ what: r.what, due: r.due, lands: r.lands.map((l) => ({ ...l, stands: past(r, l.on).words })) })))}
      draw={(room) => {
        const laid = layHowFar(roomOf(room), { rows: rows.map((r) => ({ id: r.id, due: dayNumber(r.due), lands: r.lands.map((l) => dayNumber(l.on)) })) });
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words) };
      }}
    />
  );
}

function Quiet({ align = 'start', children }: { align?: 'start' | 'end'; children: string }) {
  return (
    <Words as="small" tone="mute" align={align} balance>
      {children}
    </Words>
  );
}
