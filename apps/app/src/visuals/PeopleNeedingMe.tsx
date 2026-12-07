/**
 * The people who need me (docs/redesign.md sections 2 and 3): avatars, each in a ring of their
 * planned week (assigned days against the days they can work), those needing attention first and
 * larger. A week that is exactly full says "Full"; only the part over capacity is red, with its
 * word. It shows planned capacity, never a score of a person. Rings fill from the week the person
 * last saw.
 */
import { useId } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { layoutArcRing, layoutPeople, ringStroke, workloadRing, type Dir, type Drawing, type PlacedPerson } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Description, Press, Text, domProps } from '../ui';
import { Frame, LTR, ltrStyle } from './Frame';
import { useRoving } from './Marks';
import { personWords } from './names';
import { useMarkValues } from './useMarkMotion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface PersonNeed {
  id: string;
  name: string;
  /** The person's party colour, where people are shown by party. */
  color?: string;
  /** Days assigned in the week and the days they can work, when the reader may see them. */
  assigned?: number | null;
  capacity?: number | null;
  /** How much of theirs needs the reader; 0 or none for nothing. */
  attention?: number;
  /** Why they need the reader, in a few words ("Waits on your answer"). */
  reason?: string | null;
}

function Arc({ path, length, index, values, stroke, colour }: { path: string; length: number; index: number; values: SharedValue<number[]>; stroke: number; colour: string }) {
  const props = useAnimatedProps(() => {
    const f = Math.min(1, Math.max(0, values.value[index] ?? 0));
    return { strokeDashoffset: length * (1 - f), opacity: f > 0.001 ? 1 : 0 };
  });
  return <AnimatedPath d={path} stroke={colour} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={[length, length]} animatedProps={props} />;
}

/** The ring of a person's week round their avatar: assigned days in ink, the part over capacity in red over its start. */
function WeekRing({ person, size, lastSeen, dir }: { person: PersonNeed; size: number; lastSeen?: number | null; dir: Dir }) {
  const t = useTheme();
  const stroke = ringStroke(size);
  const known = person.assigned != null && person.capacity != null;
  const week = known ? workloadRing(person.assigned!, person.capacity!) : null;
  const before = known && lastSeen != null ? workloadRing(lastSeen, person.capacity!) : null;
  const values = useMarkValues([week?.share ?? 0, week?.over ?? 0], before ? [before.share, before.over] : null);
  const ring = layoutArcRing({ share: week?.share ?? 0, size, stroke, dir });
  const segment = ring.segments[0]!;
  return (
    <View {...LTR} style={[ltrStyle, { width: size, height: size, alignItems: 'center', justifyContent: 'center' }]}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Path d={segment.path} stroke={t.c.fill} strokeWidth={stroke} fill="none" />
        {week ? (
          <>
            <Arc path={segment.path} length={segment.length} index={0} values={values} stroke={stroke} colour={t.c.ink} />
            <Arc path={segment.path} length={segment.length} index={1} values={values} stroke={stroke} colour={t.c.red} />
          </>
        ) : null}
      </Svg>
      <Avatar name={person.name} color={person.color} size={size - 2 * stroke - space[1]} />
    </View>
  );
}

function Slot({ person, place, lastSeen, dir, drawing }: { person: PersonNeed; place: PlacedPerson; lastSeen?: number | null; dir: Dir; drawing: Drawing }) {
  const t = useTheme();
  // On a phone no word is smaller than 13 points.
  const small = drawing === 'phone' ? 'footnote' : 'caption';
  const words = personWords({ m: t.m, locale: t.locale }, person);
  const over = person.assigned != null && person.capacity != null && workloadRing(person.assigned, person.capacity).state === 'over';
  return (
    <View style={{ width: place.width, alignItems: 'center', gap: space[1] }}>
      <WeekRing person={person} size={place.size} lastSeen={lastSeen} dir={dir} />
      <Text variant={small} weight={place.attention ? '600' : '500'} align="center" numberOfLines={2} autoDirection>
        {person.name}
      </Text>
      {words.word ? (
        <Text variant={small} tone={over ? 'danger' : 'muted'} align="center">
          {words.word}
        </Text>
      ) : null}
      {place.attention && person.reason && person.reason !== words.word ? (
        <Text variant={small} tone="muted" align="center" numberOfLines={2}>
          {person.reason}
        </Text>
      ) : null}
    </View>
  );
}

function Drawn({
  people,
  lastSeen,
  width,
  drawing,
  dir,
  onPersonPress,
}: {
  people: readonly PersonNeed[];
  lastSeen?: Readonly<Record<string, number>> | null;
  width: number;
  drawing: Drawing;
  dir: Dir;
  onPersonPress?: (id: string) => void;
}) {
  const t = useTheme();
  const describedBy = useId();
  const layout = layoutPeople({ people: people.map((p) => ({ id: p.id, attention: p.attention ?? 0 })), width, drawing, dir });
  const byId = new Map(people.map((p) => [p.id, p]));
  const roving = useRoving(layout.people.length);
  const rows = Array.from({ length: layout.rows }, (_, r) => layout.people.map((place, i) => ({ place, i })).filter(({ place }) => place.row === r));
  return (
    <View style={{ gap: space[4] }}>
      {rows.map((row, r) => (
        // Rows run in the reading direction on their own, so the people keep their order in Arabic.
        <View key={r} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          {row.map(({ place, i }) => {
            const person = byId.get(place.id)!;
            const slot = <Slot person={person} place={place} lastSeen={lastSeen?.[place.id]} dir={dir} drawing={drawing} />;
            const name = personWords({ m: t.m, locale: t.locale }, person).name;
            if (!onPersonPress) {
              return (
                <View key={place.id} accessible aria-label={name}>
                  {slot}
                </View>
              );
            }
            // A button is named by the words under its avatar, as people see them (WCAG 2.5.3); their week is read after them.
            const load = personWords({ m: t.m, locale: t.locale }, person).load;
            return (
              <Press
                key={place.id}
                {...roving(i)}
                role="button"
                {...domProps({ 'aria-describedby': load ? `${describedBy}-${i}` : undefined })}
                onPress={() => onPersonPress(place.id)}
                style={({ hovered }) => ({ borderRadius: space[3], backgroundColor: hovered ? t.c.glassHover : 'transparent', paddingVertical: space[1] })}
              >
                {slot}
                {load ? <Description id={`${describedBy}-${i}`}>{load}</Description> : null}
              </Press>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function PeopleNeedingMe({
  people,
  title,
  lastSeen,
  onPersonPress,
}: {
  people: readonly PersonNeed[];
  /** The visual's title, which states the answer ("Two people are waiting on you."). */
  title: string;
  /** Each person's assigned days when the reader last looked, by id; their rings fill from there. */
  lastSeen?: Readonly<Record<string, number>> | null;
  /** Opens what the person waits on, or their sheet. */
  onPersonPress?: (id: string) => void;
}) {
  if (people.length === 0) return null;
  return (
    // Each person is read out with their week, so the people stay reachable whether or not they open anything.
    <Frame name={title} group>
      {(f) => <Drawn people={people} lastSeen={lastSeen} width={f.width} drawing={f.drawing} dir={f.dir} onPersonPress={onPersonPress} />}
    </Frame>
  );
}
