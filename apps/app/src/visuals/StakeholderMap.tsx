/**
 * The stakeholder map (docs/design-system.md section 14.4): influence by interest as four named
 * quarters, influence rising upward and interest growing in the reading direction, so Manage closely
 * is the top quarter on the end side. People are dots with their initials and their names beside
 * them in the list; dots that would overlap stack as "+n". For the managers, someone less engaged than
 * needed carries the amber edge with its words. On a phone, the quarters two by two, each with its
 * count and the names in Manage closely; a quarter opens its people.
 */
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { layoutStakeholderMap, MARK, STROKE, type Dir, type Drawing, type QuarterKey, type StakeLevel } from '@almodeer/charts';
import { interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text, initialsOf } from '../ui';
import { Frame, LTR, ltrStyle, Place } from './Frame';
import { MarkTargets, useRoving } from './Marks';

export interface MapPerson {
  id: string;
  name: string;
  influence: StakeLevel;
  interest: StakeLevel;
  quarter: QuarterKey;
  /** For the managers only: engagement now below what is wanted. */
  lessEngaged?: boolean;
}

/** The quarters in reading order: the top row first, each from the reading start. */
const READING: readonly QuarterKey[] = ['keep_satisfied', 'manage_closely', 'watch', 'keep_informed'];
const DOT = 28;

function Quarters({ people, onQuarterPress }: { people: readonly MapPerson[]; onQuarterPress?: (quarter: QuarterKey) => void }) {
  const t = useTheme();
  const s = t.m.registerPages.stakeholders;
  const roving = useRoving(READING.length);
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: MARK.gap }}>
      {READING.map((q, i) => {
        const here = people.filter((p) => p.quarter === q);
        const label = pluralise(t.locale, s.quarterCount, here.length, { quarter: s.quarters[q] });
        const names = q === 'manage_closely' ? here.map((p) => p.name) : [];
        return (
          <Press
            key={q}
            {...roving(i)}
            role="button"
            aria-label={names.length ? `${label}: ${names.join(', ')}` : label}
            disabled={!onQuarterPress}
            onPress={() => onQuarterPress?.(q)}
            style={({ hovered }) => ({
              flexBasis: '48%',
              flexGrow: 1,
              minHeight: 88,
              padding: space[3],
              gap: space[1],
              borderRadius: MARK.cellRadius,
              backgroundColor: hovered ? t.c.glassHover : t.c.fill,
              borderWidth: q === 'manage_closely' ? 1 : 0,
              borderColor: t.c.inkMuted,
            })}
          >
            <Text variant="footnote" weight="600">
              {s.quarters[q]}
            </Text>
            <Text variant="title2" weight="600" tabular>
              {String(here.length)}
            </Text>
            {names.length ? (
              <Text variant="footnote" tone="mutedOnFill" numberOfLines={2} autoDirection>
                {names.join(t.locale === 'ar' ? '، ' : ', ')}
              </Text>
            ) : null}
          </Press>
        );
      })}
    </View>
  );
}

/** The room for a first name beside a dot. */
const NAME_WIDTH = 72;

/** A person's first name, or a group's name as it is. */
const firstName = (name: string) => name.replace(/[\u2066-\u2069]/g, '').trim().split(/\s+/)[0] ?? name;

function Square({ people, width, dir, onPersonPress }: { people: readonly MapPerson[]; width: number; dir: Dir; onPersonPress?: (id: string) => void }) {
  const t = useTheme();
  const s = t.m.registerPages.stakeholders;
  const caption = t.text('caption').lineHeight;
  const axis = caption + space[2];
  const size = Math.min(t.layout === 'desktop' ? 480 : 400, width - axis);
  const layout = layoutStakeholderMap({ people, size, dot: DOT, dir });
  const x0 = dir === 'rtl' ? 0 : axis;
  const byId = new Map(people.map((p) => [p.id, p]));
  const top = caption + MARK.labelGap;
  const height = top + size + MARK.labelGap + caption;
  const marks = [
    ...layout.people.map((p) => {
      const person = byId.get(p.id)!;
      const words = interpolate(s.person, { name: person.name, quarter: s.quarters[person.quarter] });
      return { key: p.id, label: person.lessEngaged ? interpolate(t.m.visuals.withWord, { text: words, word: s.lessEngagedMark }) : words, x: x0 + p.cx - DOT / 2, y: top + p.cy - DOT / 2, width: DOT, height: DOT, onPress: () => onPersonPress?.(p.id) };
    }),
    ...layout.more.map((m, i) => ({
      key: `more${i}`,
      label: m.ids.map((id) => byId.get(id)?.name ?? '').join(', '),
      x: x0 + m.cx - DOT / 2,
      y: top + m.cy - DOT / 2,
      width: DOT,
      height: DOT,
      onPress: () => onPersonPress?.(m.ids[0]!),
    })),
  ];
  return (
    <View {...LTR} style={[ltrStyle, { width: size + axis, height }]}>
      <Svg width={size + axis} height={height} style={{ position: 'absolute' }}>
        {layout.quarters.map((q) => (
          <Rect key={q.key} x={x0 + q.x + 1} y={top + q.y + 1} width={q.width - 2} height={q.height - 2} rx={MARK.cellRadius} fill={t.c.fill} />
        ))}
        <Line x1={x0 + layout.mid} x2={x0 + layout.mid} y1={top} y2={top + size} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
        <Line x1={x0} x2={x0 + size} y1={top + layout.mid} y2={top + layout.mid} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
        {layout.people.map((p) => {
          const person = byId.get(p.id)!;
          return (
            <Circle key={p.id} cx={x0 + p.cx} cy={top + p.cy} r={DOT / 2 - 1} fill={t.c.card} stroke={person.lessEngaged ? t.c.amber : t.c.ink} strokeWidth={person.lessEngaged ? STROKE.attention : 1.5} />
          );
        })}
        {layout.people
          .filter((p) => byId.get(p.id)!.lessEngaged)
          .map((p) => (
            <Circle key={`edge${p.id}`} cx={x0 + p.cx} cy={top + p.cy} r={DOT / 2 + 0.5} fill="none" stroke={t.c.amberEdge} strokeWidth={1} />
          ))}
        {layout.more.map((m, i) => (
          <Circle key={`m${i}`} cx={x0 + m.cx} cy={top + m.cy} r={DOT / 2} fill={t.c.ink} />
        ))}
      </Svg>
      {layout.quarters.map((q) => (
        <Place key={q.key} style={{ top: top + q.y + space[2], start: x0 + q.x + space[2], width: q.width - space[4] }}>
          <Text variant="caption" weight="600" style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {s.quarters[q.key]}
          </Text>
        </Place>
      ))}
      {layout.people.map((p) => (
        <Place key={`i${p.id}`} style={{ top: top + p.cy - caption / 2, start: x0 + p.cx - DOT / 2, width: DOT }}>
          <Text variant="caption" weight="600" align="center">
            {initialsOf(byId.get(p.id)!.name)}
          </Text>
        </Place>
      ))}
      {layout.people.map((p) => {
        // Each person's first name beside their dot, on the side towards the map's middle so it stays on
        // the map, and initials are never all the map says.
        const right = p.cx < layout.mid;
        return (
          <Place key={`n${p.id}`} style={{ top: top + p.cy - caption / 2, start: right ? x0 + p.cx + DOT / 2 + space[1] : x0 + p.cx - DOT / 2 - space[1] - NAME_WIDTH, width: NAME_WIDTH }}>
            <Text variant="caption" weight="500" numberOfLines={1} autoDirection style={{ textAlign: right ? 'left' : 'right' }}>
              {firstName(byId.get(p.id)!.name)}
            </Text>
          </Place>
        );
      })}
      {layout.more.map((m, i) => (
        <Place key={`mi${i}`} style={{ top: top + m.cy - caption / 2, start: x0 + m.cx - DOT / 2, width: DOT }}>
          <Text variant="caption" weight="600" tone="onButton" align="center" tabular>
            {`+${m.ids.length}`}
          </Text>
        </Place>
      ))}
      <Place style={{ top: 0, start: x0, width: size }}>
        <Text variant="caption" weight="500" tone="muted" align="center">
          {s.influence}
        </Text>
      </Place>
      <Place style={{ top: top + size + MARK.labelGap, start: x0, width: size }}>
        <Text variant="caption" weight="500" tone="muted" align="center">
          {s.interest}
        </Text>
      </Place>
      {onPersonPress ? <MarkTargets marks={marks} /> : null}
    </View>
  );
}

/** On desktop, the people by quarter beside the map, named in full, with the words of any mark they carry. */
function Beside({ people }: { people: readonly MapPerson[] }) {
  const t = useTheme();
  const s = t.m.registerPages.stakeholders;
  const order: readonly QuarterKey[] = ['manage_closely', 'keep_satisfied', 'keep_informed', 'watch'];
  return (
    <View style={{ flex: 1, gap: space[3], paddingTop: space[5] }}>
      {order.map((q) => {
        const here = people.filter((p) => p.quarter === q);
        if (here.length === 0) return null;
        return (
          <View key={q} style={{ gap: 2 }}>
            <Text variant="footnote" weight="600">
              {s.quarters[q]}
            </Text>
            {here.map((p) => (
              <Text key={p.id} variant="footnote" tone="muted" autoDirection>
                {p.lessEngaged ? interpolate(t.m.visuals.withWord, { text: p.name, word: s.lessEngagedMark }) : p.name}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}

function Drawn({ people, width, drawing, dir, onPersonPress, onQuarterPress }: { people: readonly MapPerson[]; width: number; drawing: Drawing; dir: Dir; onPersonPress?: (id: string) => void; onQuarterPress?: (q: QuarterKey) => void }) {
  if (drawing === 'phone') return <Quarters people={people} onQuarterPress={onQuarterPress} />;
  if (drawing === 'tablet') return <Square people={people} width={width} dir={dir} onPersonPress={onPersonPress} />;
  return (
    <View style={{ flexDirection: 'row', gap: space[8], alignItems: 'flex-start' }}>
      <Square people={people} width={Math.min(width - 240, 520)} dir={dir} onPersonPress={onPersonPress} />
      <Beside people={people} />
    </View>
  );
}

export function StakeholderMap({
  people,
  title,
  summary,
  onPersonPress,
  onQuarterPress,
}: {
  people: readonly MapPerson[];
  title: string;
  summary: string;
  onPersonPress?: (id: string) => void;
  onQuarterPress?: (quarter: QuarterKey) => void;
}) {
  return (
    <Frame name={`${title} ${summary}`} group={!!(onPersonPress || onQuarterPress)}>
      {(f) => <Drawn people={people} width={f.width} drawing={f.drawing} dir={f.dir} onPersonPress={onPersonPress} onQuarterPress={onQuarterPress} />}
    </Frame>
  );
}
