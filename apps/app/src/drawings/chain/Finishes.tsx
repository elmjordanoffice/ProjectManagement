import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, finishesForm, layFinishes, isoOfDay } from '@almodeer/charts';
import { landsWords, partsWords, type SlipBit } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { useFaces } from '../../schedule/type';
import { Act } from '../../kit/parts/Buttons';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { web } from '../../ui/web';
import { Drawing } from '../Drawing';
import { Stone } from '../marks';
import { Shapes } from '../Shapes';
import type { FinishesProps, ProjectEnd } from './contract';
import { placed, useAxisWords, useWorkRoom } from './shared';

const numbered = (on: string | null | undefined): number | null => (on ? dayNumber(on) : null);

/** What stands under a project's day, in one run of words: how it stands to the contract, then what the day rests on. */
function Under({ of, room, after = false }: { of: readonly SlipBit[]; /** How wide a line of them may be. */ room: number; after?: boolean }) {
  // Each stands on one line of its own, but where no line here can hold it.
  const faces = useFaces();
  return of.map(({ words, strong, late }, i) => (
    <Words key={i} as="note" weight={strong ? '600' : undefined} tone={late ? 'lateInk' : i === 0 && of.length > 1 ? 'ink' : strong ? 'ink' : 'mute'}>
      {i === 0 ? (after ? ' · ' : '') : ' '}
      {faces.wide(words, 'note', strong ? '600' : '400') > room ? words.replaceAll('\u00A0', ' ') : words}
    </Words>
  ));
}

/** Several projects on one calendar: what has passed of each, its contract's date and where it is heading, each opened by its own row. */
export function Finishes({ today, label, projects, alone = false, onList }: FinishesProps) {
  const { locale, keyboard } = useLook();
  const say = landsWords(locale, today);
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const [held, setHeld] = useState<string | null>(null);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const rows = projects.map((p) => ({
    id: p.id,
    start: numbered(p.start),
    due: numbered(p.due?.on),
    lands: p.met || p.delivered ? null : numbered(p.lands?.pace ?? p.lands?.plan),
    delivered: p.met ? null : numbered(p.delivered?.on),
    met: p.met ? numbered(p.metOn ?? p.due?.on ?? today) : null,
    ...(p.lost ? { lost: true } : {}),
  }));
  const whole = (p: ProjectEnd) => {
    const { day, under } = say.projectEnds(p);
    return say.named(p.name, [p.status?.words ?? '', [day.words, ...under.map((u) => u.words)].join(' '), p.due && !p.met && (p.delivered || p.lands?.pace || p.lands?.plan) ? say.due(p.due).said : '', p.note ?? '']);
  };

  return (
    <Drawing
      said={label}
      draw={(room) => {
        const phone = finishesForm(room) === 0;
        const laid = layFinishes(roomOf(room), { today: dayNumber(today), rows, alone: !!alone, quarterName: (day, year) => say.quarter(isoOfDay(day), year) });
        const words = (key: string): ReactNode => {
          const [kind, id = '', year] = key.split(':');
          if (kind === 'quarter')
            return (
              <Words as="small" tone="mute" piece>
                {say.quarter(id, year === 'year')}
              </Words>
            );
          if (kind === 'more')
            return (
              <Act small onPress={onList}>
                {partsWords(locale).more(laid.left)}
              </Act>
            );
          const p = byId.get(id);
          if (!p) return axis(key);
          if (kind === 'due')
            return (
              p.due && (
                <Words as="small" tone="mute" piece>
                  {say.due(p.due).words}
                </Words>
              )
            );
          if (kind === 'end') {
            const { day, under: stands } = say.projectEnds(p);
            const wide = laid.places.find((place) => place.key === key)?.w ?? room.width;
            // How late it is and what that rests on were said over the drawing where they are told there. What stands under a name goes here where there is none.
            const under = alone === 'told' ? (stands.some((bit) => bit.strong) ? [] : stands) : alone && p.note ? [...stands, { words: p.note }] : stands;
            if (phone)
              return (
                <Words as="note" weight="600" tone={day.late ? 'lateInk' : 'ink'}>
                  {day.words}
                  <Under of={under} room={wide} after={!!day.words} />
                </Words>
              );
            return (
              <View>
                <Words as="name" tone={day.late ? 'lateInk' : 'ink'} balance>
                  {day.words}
                </Words>
                {under.length ? (
                  <Words as="note" tone="mute">
                    <Under of={under} room={wide} />
                  </Words>
                ) : null}
              </View>
            );
          }
          return (
            <View style={{ alignItems: 'flex-start' }}>
              <Words as="body" weight="600" record tight style={held === p.id ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : undefined}>
                {p.name}
              </Words>
              {p.lost ? (
                <View role="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18 }}>
                  <Words as="note" weight="500">
                    {say.notLoaded}
                  </Words>
                  <Act small onPress={p.lost.onAgain}>
                    {say.again}
                  </Act>
                </View>
              ) : null}
              {!p.lost && p.status ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                  {p.status.stone ? <Stone state={p.status.stone} /> : null}
                  <Words as="note" weight={p.status.stone === 'risk' || p.status.stone === 'late' ? '500' : undefined} tone={p.status.stone === 'risk' ? 'riskInk' : p.status.stone === 'late' ? 'lateInk' : p.status.stone ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
                    {p.status.words}
                  </Words>
                </View>
              ) : null}
              {!p.lost && p.note ? (
                <Words as="note" tone="mute">
                  {p.note}
                </Words>
              ) : null}
            </View>
          );
        };
        // What a row's own words say, its press says to a screen reader, once and whole.
        const inRow = (key: string) => /^(name|due|end):/.test(key) && !byId.get(key.slice(key.indexOf(':') + 1))?.lost;
        return {
          height: laid.height,
          under: <Shapes of={laid.under} />,
          over: <Shapes of={laid.over} />,
          labels: placed(laid.places, words, inRow),
          press: laid.rows.map(({ id, y, h }) => {
            const p = byId.get(id)!;
            const leave = () => setHeld((was) => (was === id ? null : was));
            return (
              <Target
                key={id}
                to={p.open}
                aria-label={whole(p)}
                onHoverIn={() => setHeld(id)}
                onHoverOut={leave}
                onFocus={() => keyboard && setHeld(id)}
                onBlur={leave}
                style={{ position: 'absolute', start: -8, top: y, width: room.width + 8, height: h, borderRadius: 12 }}
              />
            );
          }),
        };
      }}
    />
  );
}
