/**
 * The people who need me (docs/redesign.md sections 2 and 3): avatars, each in a ring of their
 * planned week (assigned days against the days they can work), those needing attention first and
 * larger. A week that is exactly full says "Full"; only the part over capacity is red, with its
 * word, which names the week it is about, and the week after where the page shows both. It shows
 * planned capacity, never a score of a person. Rings fill from the week the person
 * last saw.
 */
import { useId, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { layoutArcRing, layoutPeople, ringStroke, workloadRing, type Dir, type Drawing, type PlacedPerson } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Description, Press, Text, domProps } from '../ui';
import { Frame, LTR, ltrStyle } from './Frame';
import { useRoving } from './Marks';
import { isOver, personWords, type WeekDays } from './names';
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
  /** The same for the week after, on a page that shows both. */
  next?: WeekDays | null;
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
      {/* A week the reader may not see draws no ring at all: an empty track would say the week is empty. */}
      {week ? (
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Path d={segment.path} stroke={t.c.fill} strokeWidth={stroke} fill="none" />
          <Arc path={segment.path} length={segment.length} index={0} values={values} stroke={stroke} colour={t.c.ink} />
          <Arc path={segment.path} length={segment.length} index={1} values={values} stroke={stroke} colour={t.c.red} />
        </Svg>
      ) : null}
      <Avatar name={person.name} color={person.color} size={size - 2 * stroke - space[1]} />
    </View>
  );
}

function Slot({ person, place, lastSeen, dir, drawing }: { person: PersonNeed; place: PlacedPerson; lastSeen?: number | null; dir: Dir; drawing: Drawing }) {
  const t = useTheme();
  // On a phone no word is smaller than 13 points.
  const small = drawing === 'phone' ? 'footnote' : 'caption';
  const words = personWords({ m: t.m, locale: t.locale }, person);
  const over = isOver(person);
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

/**
 * A person who opens something. The button is named by what it shows, their name and any word
 * beneath it, so what is heard matches what is seen (WCAG 2.5.3); their week is read after it.
 */
function PersonButton({
  person,
  place,
  roving,
  onPress,
  children,
}: {
  person: PersonNeed;
  place: PlacedPerson;
  roving: ReturnType<ReturnType<typeof useRoving>>;
  onPress: () => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const describedBy = useId();
  const words = personWords({ m: t.m, locale: t.locale }, person);
  // What the slot does not show: the week's days, and why they need the reader when that is not beneath their name.
  const reasonSeen = !!person.reason && (person.reason === words.word || place.attention);
  const unseen = [words.load, person.reason && !reasonSeen ? person.reason : null].filter(Boolean).join(' · ');
  return (
    <Press
      {...roving}
      role="button"
      onPress={onPress}
      {...domProps({ 'aria-describedby': unseen ? describedBy : undefined })}
      style={({ hovered }) => ({ borderRadius: space[3], backgroundColor: hovered ? t.c.glassHover : 'transparent', paddingVertical: space[1] })}
    >
      {children}
      {unseen ? <Description id={describedBy}>{unseen}</Description> : null}
    </Press>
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
            if (!onPersonPress) {
              return (
                <View key={place.id} accessible aria-label={personWords({ m: t.m, locale: t.locale }, person).name}>
                  {slot}
                </View>
              );
            }
            return (
              <PersonButton key={place.id} person={person} place={place} roving={roving(i)} onPress={() => onPersonPress(place.id)}>
                {slot}
              </PersonButton>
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
