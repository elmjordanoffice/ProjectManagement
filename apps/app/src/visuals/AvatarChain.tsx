/**
 * Chains of who waits on whom (docs/design-system.md section 14.4, chains; docs/redesign.md section
 * 2, from Holding others up): each item a 10-radius box with its owner's avatar, its name and date,
 * joined by connectors in the reading direction. Chains that meet are drawn once with their
 * starting points on top; the longest chain is ink at 1.5 and the rest muted at 1. A link that makes
 * a date late is red; "Late" stands only on an item past its date. Down on a phone; across, wrapping, wider.
 */
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { layoutChain, MARK, SIZES, STROKE, type ChainLinkInput, type Dir, type Drawing } from '@almodeer/charts';
import { troubleLabel } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { shortName } from '../plan/data';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, domProps, Text } from '../ui';
import { Frame, LTR, ltrStyle, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';
import { chainItemName } from './names';

export interface ChainItem {
  id: string;
  name: string;
  owner: { name: string; color?: string };
  /** Its date as the page shows it ("10 Mar"). */
  date?: string | null;
  /** The word on its box: late, past its own date, whatever leads into it; or waiting, the reader's own work that earlier work holds up. */
  told?: 'late' | 'waiting';
}

const ITEM_HEIGHT = { down: 56, across: 72 } as const;
const AVATAR = 28;

/** Marks that keep a name's own direction in a sentence; a name alone on its line takes its direction itself. */
const ISOLATES = /[\u2066-\u2069]/g;

function Box({ item, width, height }: { item: ChainItem; width: number; height: number }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  // The owner's name in full where the box has room for it, else the first name and an initial (always
  // beside a word). It runs in its own direction, so where even that is cut, it is cut at its end: an
  // English name in an Arabic box never loses its beginning. Where not even the short name fits, the
  // avatar's initials stand for the owner, and the date and the word stay whole on their one line.
  const word = item.told === 'late' ? t.m.visuals.late : item.told === 'waiting' ? troubleLabel(t.locale, 'waiting') : null;
  const plain = item.owner.name.replace(ISOLATES, '');
  const room =
    width - space[2] * 2 - AVATAR - space[2] - (item.date ? labelWidth(`· ${item.date}`, 'caption') + space[1] : 0) - (word ? labelWidth(word, 'caption') + space[1] : 0);
  const short = shortName(plain);
  const owner = !word && labelWidth(plain, 'caption') <= room ? plain : word && labelWidth(short, 'caption') > room ? null : short;
  // The box sits in the drawing's left-to-right space; its own avatar and words follow the interface's direction.
  return (
    <View {...domProps({ dir: t.dir })} style={{ direction: t.dir, width, height, borderRadius: MARK.boxRadius, borderCurve: 'continuous', backgroundColor: t.c.fill, padding: space[2], flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
      <Avatar name={item.owner.name} color={item.owner.color} size={AVATAR} />
      <View style={{ flex: 1 }}>
        <Text variant="footnote" weight="600" numberOfLines={height > 60 ? 2 : 1} autoDirection>
          {item.name}
        </Text>
        <View style={{ flexDirection: 'row', gap: space[1] }}>
          {/* When room is short the owner's name gives way, never the date: beside a word it is the first name and an initial at most, never a cut name. */}
          {owner ? (
            <Text variant="caption" tone="mutedOnFill" numberOfLines={1} style={{ flexShrink: 1 }} autoDirection>
              {owner}
            </Text>
          ) : null}
          {item.date ? (
            <Text variant="caption" tone="mutedOnFill" numberOfLines={1} tabular style={{ flexShrink: 0 }}>
              {owner ? `· ${item.date}` : item.date}
            </Text>
          ) : null}
          {word ? (
            <Text variant="caption" tone={item.told === 'late' ? 'danger' : 'mutedOnFill'} numberOfLines={1} style={{ flexShrink: 0 }}>
              {word}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Drawn({
  items,
  links,
  width,
  drawing,
  dir,
  onItemPress,
}: {
  items: readonly ChainItem[];
  links: readonly ChainLinkInput[];
  width: number;
  drawing: Drawing;
  dir: Dir;
  onItemPress?: (id: string) => void;
}) {
  const t = useTheme();
  const down = drawing === 'phone';
  const itemHeight = down ? ITEM_HEIGHT.down : ITEM_HEIGHT.across;
  const layout = layoutChain({
    ids: items.map((i) => i.id),
    links,
    width,
    drawing: down ? 'down' : 'across',
    itemWidth: down ? width : SIZES.chainItem[drawing === 'desktop' ? 'desktop' : 'tablet'],
    itemHeight,
    dir,
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  const name = (id: string) => {
    const item = byId.get(id)!;
    return chainItemName({ m: t.m, locale: t.locale }, { name: item.name, owner: item.owner.name, date: item.date, told: item.told });
  };
  // Reading order: by step along the chain, starting points first.
  const ordered = [...layout.nodes].sort((a, b) => a.level - b.level || a.y - b.y);
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute' }}>
        {layout.links.map((l) => (
          <Path
            key={`${l.from}-${l.to}`}
            d={l.path}
            fill="none"
            stroke={l.late ? t.c.red : l.longest ? t.c.ink : t.c.inkMuted}
            strokeWidth={l.longest || l.late ? STROKE.connectorLongest : STROKE.connector}
          />
        ))}
      </Svg>
      {layout.nodes.map((n) => (
        <View
          key={n.id}
          accessible={!onItemPress}
          aria-label={onItemPress ? undefined : name(n.id)}
          style={{ position: 'absolute', start: n.x, top: n.y }}
        >
          <Box item={byId.get(n.id)!} width={n.width} height={n.height} />
        </View>
      ))}
      {onItemPress ? (
        <MarkTargets
          marks={ordered.map((n) => ({ key: n.id, label: name(n.id), x: n.x, y: n.y, width: n.width, height: n.height, onPress: () => onItemPress(n.id) }))}
        />
      ) : null}
    </View>
  );
}

export function AvatarChain({
  items,
  links,
  title,
  onItemPress,
}: {
  items: readonly ChainItem[];
  /** `to` waits on `from`; a late link makes `to` land late. */
  links: readonly ChainLinkInput[];
  /** The visual's title, which states the answer ("Two of yours hold up five others."). */
  title: string;
  onItemPress?: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <Frame name={title} group>
      {(f) => <Drawn items={items} links={links} width={f.width} drawing={f.drawing} dir={f.dir} onItemPress={onItemPress} />}
    </Frame>
  );
}
