import { useState } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Face } from '../../drawings';
import { Menu, Target, useLook, Words, type Person } from '../../kit';
import { pressedIn } from '../../kit/parts/Buttons';
import { Icon } from '../../ui';
import { CheckIcon, PlusIcon } from '../../ui/icons';

export interface Pickable extends Person {
  id: string;
}

/** Faces to choose one from, the first few in sight and the rest a press away. Pressed again, one lets go. */
export function WhoPick({ chosen, onChoose, ...rest }: { label: string; people: readonly Pickable[]; chosen: string | null; onChoose: (id: string | null) => void; /** "Someone else". */ others: string }) {
  return <Faces {...rest} chosen={chosen ? [chosen] : []} onPress={(id) => onChoose(id === chosen ? null : id)} />;
}

/** The same for any number of them: whoever is called from the rest stands with the first. */
export function WhoPicks({ chosen, onChoose, ...rest }: { label: string; people: readonly Pickable[]; chosen: readonly string[]; onChoose: (ids: string[]) => void; others: string }) {
  return <Faces {...rest} many chosen={chosen} onPress={(id) => onChoose(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])} />;
}

function Faces({ label, people, chosen, onPress, others, many = false }: { label: string; people: readonly Pickable[]; chosen: readonly string[]; onPress: (id: string) => void; others: string; many?: boolean }) {
  const { c, scale } = useLook();
  // Who was chosen from the rest keeps a place among the first while the panel is open.
  const [called, setCalled] = useState<readonly string[]>([]);
  const room = scale > 1.3 ? 2 : 4;
  const all = people.length <= room + 1;
  const first = all ? [...people] : people.slice(0, room);
  const kept = people.filter((p) => !first.includes(p) && (called.includes(p.id) || chosen.includes(p.id)));
  // One of them takes the last place; any number stand after the first.
  const shown = many ? [...first, ...kept] : kept[0] ? [...first.slice(0, room - 1), kept.find((p) => called.includes(p.id)) ?? kept[0]] : first;
  const place = { width: `${100 / (room + 1)}%` } as const;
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
