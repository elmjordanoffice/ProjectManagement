import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Face } from '../../drawings';
import { Loading, Menu, NotLoaded, Target, useLook, Words, type Person } from '../../kit';
import { pressedIn } from '../../kit/parts/Buttons';
import { toChoose } from '../../lib/toChoose';
import { usePeople } from '../../screens/hooks';
import { Icon } from '../../ui';
import { CheckIcon, PlusIcon } from '../../ui/icons';

type Parties = NonNullable<ReturnType<typeof usePeople>['data']>['parties'];

/** What is chosen from the people of the project, once they are there. Until then it says that they are on their way, or that they didn't load, and never offers an empty choice. */
export function OfPeople({ children }: { children: (parties: Parties) => ReactNode }) {
  const people = usePeople();
  if (people.data) return children(people.data.parties);
  return people.error ? <NotLoaded error={people.error} onRetry={() => void people.refetch()} /> : <Loading blocks={[{ kind: 'drawing', height: 84 }]} />;
}

export interface Pickable extends Person {
  id: string;
  onProject: boolean;
}

/** Faces to choose one from, the first few in sight and the rest a press away. Pressed again, one lets go. */
export function WhoPick({ chosen, onChoose, ...rest }: { label: string; people: readonly Pickable[]; chosen: string | null; onChoose: (id: string | null) => void; /** "Someone else". */ others: string }) {
  return <Faces {...rest} chosen={chosen ? [chosen] : []} onPress={(id) => onChoose(id === chosen ? null : id)} />;
}

/** The same for any number of them: whoever is called from the rest stands with the first. */
export function WhoPicks({ chosen, onChoose, ...rest }: { label: string; people: readonly Pickable[]; chosen: readonly string[]; onChoose: (ids: string[]) => void; others: string }) {
  return <Faces {...rest} many chosen={chosen} onPress={(id) => onChoose(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])} />;
}

/** One line of faces: whoever was chosen when the panel opened has a place in it, before the first people who weren't. */
function lineOf(people: readonly Pickable[], room: number, chosen: readonly string[]): Pickable[] {
  let free = Math.max(0, room - people.filter((p) => chosen.includes(p.id)).length);
  return people.filter((p) => chosen.includes(p.id) || free-- > 0);
}

function Faces({ label, people: named, chosen, onPress, others, many = false }: { label: string; people: readonly Pickable[]; chosen: readonly string[]; onPress: (id: string) => void; others: string; many?: boolean }) {
  const { c, scale } = useLook();
  // Who was chosen from the rest keeps a place among the first while the panel is open.
  const [called, setCalled] = useState<readonly string[]>([]);
  const [before] = useState(chosen);
  const people = toChoose(named, [...before, ...chosen]);
  const large = scale > 1.3;
  const room = large ? 2 : 4;
  const all = people.length <= room + 1;
  const first = all ? [...people] : many ? lineOf(people, room, before) : people.slice(0, room);
  const kept = people.filter((p) => !first.includes(p) && (called.includes(p.id) || chosen.includes(p.id)));
  // One of them takes the last place; any number stand after the first.
  const shown = many ? [...first, ...kept] : kept[0] ? [...first.slice(0, room - 1), kept.find((p) => called.includes(p.id)) ?? kept[0]] : first;
  // In large text a narrow phone takes two on a line, so a name's words stay whole.
  const place = { width: `${100 / (room + 1)}%`, minWidth: large ? 60 * scale : 0 } as const;
  const cell = { alignItems: 'center', alignSelf: 'stretch', gap: 8, paddingVertical: 4, paddingHorizontal: 2, borderRadius: corners.choice } as const;
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 8 }}>
      {shown.map((p) => {
        const on = chosen.includes(p.id);
        return (
          <View key={p.id} style={place}>
            <Target to={{ onPress: () => onPress(p.id) }} {...pressedIn(on)} style={cell}>
              <View style={{ borderRadius: 40, padding: 3, borderWidth: 2, borderColor: on ? c.ink : 'transparent' }}>
                <Face size="medium" initials={p.initials} side={p.side} photo={p.photo} />
                {on ? (
                  <View style={{ position: 'absolute', end: -4, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ink, borderWidth: 2, borderColor: c.paper }}>
                    <Icon icon={CheckIcon} size={12} weight="bold" color={c.paper} />
                  </View>
                ) : null}
              </View>
              <Words as="small" weight={on ? '600' : '500'} align="center" record>
                {p.name}
              </Words>
            </Target>
          </View>
        );
      })}
      {shown.length === people.length ? null : (
        <View style={place}>
          <Menu
            label={others}
            groups={[people.filter((p) => !shown.includes(p)).map((p) => ({ words: p.name, onPress: () => (setCalled(many ? [...called, p.id] : [p.id]), onPress(p.id)) }))]}
            button={(way) => (
              <Target to={{ onPress: way.onPress }} aria-expanded={way.opens.open} style={cell}>
                <View style={{ padding: 3, borderWidth: 2, borderColor: 'transparent' }}>
                  <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: c.control, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon icon={PlusIcon} size={20} color={c.ink} />
                  </View>
                </View>
                <Words as="small" weight="500" align="center">
                  {others}
                </Words>
              </Target>
            )}
          />
        </View>
      )}
    </View>
  );
}
