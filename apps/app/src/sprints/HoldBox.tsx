/**
 * The sprint as something that holds: an open box beside the backlog, the same box lying down on a phone, and under it who
 * does what, by name, with each item's points as bricks. It is a plan and not a score: nobody's points are added up.
 */
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { layHold, layLying, stepOf, type HoldData } from '@almodeer/charts';
import type { CountUnitWord, SprintPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { placed, useWorkRoom } from '../drawings/chain/shared';
import { Drawing } from '../drawings/Drawing';
import { Face } from '../drawings/marks';
import { Shapes } from '../drawings/Shapes';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { mark } from '../schedule/mark';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { XIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import { Bricks } from './Bricks';
import type { BacklogItem } from './data';
import { ItsPoints } from './ItemRows';
import type { Work } from './useWork';

export interface HeldIn {
  item: BacklogItem;
  /** In the unit the sprint is counted in; nothing where it has no estimate. */
  size: number | null;
  /** It is still open in the sprint that runs, and comes back only if that one doesn't finish it. */
  dashed: boolean;
}

/** A sentence with its number in bold. */
export function Bold({ text, n }: { text: string; n: string }) {
  const [before, after] = text.split('{n}');
  return (
    <>
      {before}
      <Words weight="600" figures>
        {n}
      </Words>
      {after}
    </>
  );
}

interface BoxProps {
  held: readonly HeldIn[];
  average: number | null;
  past: readonly { key: string; done: number; words: string }[];
  unit: CountUnitWord;
  /** How much room there is, or by how much it is over. */
  room: string | null;
  sprint: { number: number; name: string | null };
  w: SprintPageWords;
}

const dataOf = ({ held, average, past }: Pick<BoxProps, 'held' | 'average' | 'past'>): HoldData => ({ items: held.map(({ item, size, dashed }) => ({ key: item.id, size, dashed })), average, past });

/** What the picture says to someone who doesn't see it: the average and the last sprints it is measured by. What is in it is a list of its own. */
function saidOf({ average, past, room, sprint, w }: BoxProps): string {
  const p = w.planning;
  return [w.of(p.inside, sprint), room, average === null ? null : w.fill(p.mark.average, { n: w.n(average) }), ...past.map((s) => w.fill(p.mark.sprint, { n: w.n(s.done), sprint: s.words }))].filter(Boolean).join(w.comma);
}

/** The words on the box's edge. */
function useMarks({ average, past, w }: BoxProps, items: readonly HeldIn[]) {
  const p = w.planning;
  return (key: string): ReactNode => {
    if (key === 'average')
      return (
        <Words as="small" weight="600" piece>
          {w.fill(p.mark.average, { n: w.n(average!) })}
        </Words>
      );
    const [kind, id] = key.split(':') as [string, string];
    if (kind === 'size')
      return (
        <Words as="note" weight="600" figures>
          {w.n(items.find((i) => i.item.id === id)!.size!)}
        </Words>
      );
    const sprint = past.find((s) => s.key === id)!;
    return (
      <Words as="small" tone="mute" balance={false}>
        <Bold text={p.mark.sprint.replace('{sprint}', sprint.words)} n={w.n(sprint.done)} />
      </Words>
    );
  };
}

/** The tallest the box may stand: a team that finishes many gets a shorter step, not a longer page. */
const TALLEST = 760;

export function HoldBox({ tablet, onOut, ...box }: BoxProps & { tablet: boolean; onOut?: ((item: BacklogItem) => void) | undefined }) {
  const { held, w } = box;
  const { scale, letters, c, locale } = useLook();
  const roomOf = useWorkRoom();
  const data = useMemo(() => dataOf(box), [box]);
  const words = useMarks(box, held);
  const step = stepOf(data, (tablet ? 40 : 26) * Math.min(1.5, scale), TALLEST);
  const [note, small] = [letters('note').lineHeight, letters('small').lineHeight];
  return (
    <Drawing
      said={saidOf(box)}
      draw={(room) => {
        const laid = layHold(roomOf(room), data, step);
        const slot = (key: string) => held.find(({ item }) => item.id === key)!;
        return {
          height: laid.height,
          under: <Shapes of={laid.shapes} />,
          labels: placed(laid.places, words),
          press: (
            <View role="list" aria-label={w.of(w.planning.inside, box.sprint)} pointerEvents="box-none" style={{ height: laid.height }}>
              {laid.slots.map(({ key, x, y, w: wide, h }) => {
                const { item, dashed } = slot(key);
                const line = h >= note + 8 ? note : small;
                const lines = h >= line ? Math.max(1, Math.floor((h - 2) / line)) : 0;
                const out = !dashed && onOut;
                return (
                  <View key={key} role="listitem" {...mark(out ? { card: key, flat: '' } : {})} style={{ position: 'absolute', start: x, top: y, width: wide, height: h, paddingStart: 11, paddingEnd: out ? 4 : 11, flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
                    <Heard>{`${item.name}${locale === 'ar' ? '، ' : ', '}${item.estimate === null ? w.board.noEstimate : w.size('points', item.estimate)}`}</Heard>
                    {lines > 0 ? (
                      <View aria-hidden style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Words as={line === note ? 'note' : 'small'} weight="600" figures>
                          {item.estimate === null ? '–' : w.n(item.estimate)}
                        </Words>
                        <Words as={line === note ? 'note' : 'small'} weight={dashed ? '400' : '500'} tone={dashed ? 'mute' : 'ink'} record={Math.min(3, lines)} style={{ flex: 1, minWidth: 0 }}>
                          {item.name}
                        </Words>
                      </View>
                    ) : null}
                    {out ? (
                      <Target to={{ onPress: () => out(item) }} aria-label={w.named(w.planning.out, item.name)} ring="inside" {...mark({ more: '' })} style={({ hovered }) => ({ width: tablet ? 44 : 36, height: Math.min(h, tablet ? 44 : 36), alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
                        <Icon icon={XIcon} weight="bold" size={14} color={c.ink} />
                      </Target>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ),
        };
      }}
    />
  );
}

/**
 * A phone's: it lies under the page's name while the backlog goes by, and a press anywhere on it opens what is in it.
 * `counted`: how much is chosen stands in the bar at the foot already, so here it is only heard.
 */
export function LyingBox({ chosen, counted, onPress, ...box }: BoxProps & { chosen: string; counted: boolean; onPress: () => void }) {
  const { held, room, w } = box;
  const roomOf = useWorkRoom();
  const data = useMemo(() => dataOf(box), [box]);
  const words = useMarks(box, held);
  const said = [w.of(w.planning.inside, box.sprint), room, chosen].filter(Boolean).join(w.comma);
  return (
    <View testID="planning-summary">
      <View aria-hidden>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, paddingBottom: 6 }}>
          {room ? (
            <Words as="name" weight="600" balance={false}>
              {room}
            </Words>
          ) : null}
          {counted ? null : (
            <Words as="note" tone="mute" piece>
              {chosen}
            </Words>
          )}
        </View>
        <Drawing
          said={said}
          draw={(space) => {
            const laid = layLying(roomOf(space), data);
            const shares = new Map(laid.places.map(({ key, share }) => [key, share]));
            const labels = placed(laid.places, words).map((label) => {
              if (!label.key.startsWith('size:')) return label;
              const share = shares.get(label.key);
              return { ...label, bare: true, words: share ? <View style={{ transform: [{ scale: share }] }}>{label.words}</View> : label.words };
            });
            return { height: laid.height, under: <Shapes of={laid.shapes} />, labels };
          }}
        />
      </View>
      <Target to={{ onPress }} aria-label={said} {...domProps({ 'aria-haspopup': 'dialog' })} ring="inside" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} />
    </View>
  );
}

/** What the row of what nobody has is called: whose it is not, what they are, and what a press does. */
export const giveSaid = (w: SprintPageWords, items: readonly { name: string }[]): string => `${w.board.nobody}: ${w.names(items.map((i) => i.name))}. ${w.give.go}`;

/** Each person's items as runs of bricks, by name, and those nobody has yet. */
export function WhoDoesWhat({ items, unit, w, voices, onGive }: { items: readonly HeldIn[]; unit: CountUnitWord; w: SprintPageWords; voices: Work['voices']; /** Whoever may, gives what nobody has yet to someone. */ onGive?: ((items: readonly BacklogItem[]) => void) | undefined }) {
  const { c, locale } = useLook();
  const rows = useMemo(() => {
    const by = new Map<string, BacklogItem[]>();
    for (const { item } of items) for (const name of item.owners) by.set(name, [...(by.get(name) ?? []), item]);
    const own = [...by].sort(([a], [b]) => a.localeCompare(b, locale)).map(([name, list]) => ({ name: name as string | null, list }));
    const nobody = items.filter(({ item }) => !item.owners.length).map(({ item }) => item);
    return nobody.length ? [...own, { name: null, list: nobody }] : own;
  }, [items, locale]);
  if (!rows.length) return null;
  const row = { minHeight: 40, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 8, rowGap: 4 } as const;
  return (
    <View role="group" aria-label={w.planning.who} style={{ marginTop: 16 }}>
      <View role="list" style={{ gap: 4 }}>
        {rows.map(({ name, list }) => {
          const its = (
            <>
              <Face {...(name ? { initials: initialsOf(name), side: voices.side(name) } : {})} size="small" />
              <Words as="note" weight={name ? '500' : '400'} tone={name ? 'ink' : 'mute'} style={{ minWidth: 76, marginEnd: 4 }}>
                {name ? w.first('{name}', name) : w.board.nobody}
              </Words>
              <Heard>{w.names(list.map((i) => i.name))}</Heard>
              {unit === 'items' || list.some((i) => i.estimate === null) ? (
                <View aria-hidden>
                  <Words as="note" tone="mute">
                    {w.size('items', list.length)}
                  </Words>
                </View>
              ) : (
                list.map((i) => <Bricks key={i.id} points={i.estimate} done={false} size={{ width: 9, height: 10 }} />)
              )}
            </>
          );
          const give = name ? undefined : onGive;
          return (
            <View key={name ?? ''} role="listitem">
              {give ? (
                <Target to={{ onPress: () => give(list) }} aria-label={giveSaid(w, list)} ring="inside" {...domProps({ 'aria-haspopup': 'dialog' })} style={({ hovered }) => [row, { minHeight: 44, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined }]}>
                  {its}
                  <Words as="note" weight="600" style={{ marginStart: 'auto', textDecorationLine: 'underline', textDecorationColor: c.control }}>
                    {w.give.go}
                  </Words>
                </Target>
              ) : (
                <View style={row}>{its}</View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** An item in the panel a phone opens: its points, what brings it back, and the cross that takes it out. */
export function InsideRow({ item, w, note, onOut }: { item: BacklogItem; w: SprintPageWords; note: string | null; onOut?: (() => void) | undefined }) {
  const { c } = useLook();
  return (
    <View role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, borderBottomWidth: 1, borderColor: c.hair }}>
      <ItsPoints points={item.estimate} look={note ? 'dashed' : 'line'} w={w} />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
        <Words as="note" weight="500" record="whole">
          {item.name}
        </Words>
        {note ? (
          <Words as="small" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
      {onOut ? (
        <Target to={{ onPress: onOut }} aria-label={w.named(w.planning.out, item.name)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon icon={XIcon} weight="bold" size={16} color={c.ink} />
        </Target>
      ) : null}
    </View>
  );
}
