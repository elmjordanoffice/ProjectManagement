/**
 * The thumbnail grid of documents (docs/redesign.md sections 2 and 3, Documents): page-shaped tiles
 * with the document's title, its kind and its state as a stone and word. The preview is a generic
 * page until real page previews are drawn.
 */
import { View } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { layoutThumbnails, type Drawing } from '@almodeer/charts';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Press, Status, Text } from '../ui';
import { FileTextIcon, LockSimpleIcon } from '../ui/icons';
import { Frame } from './Frame';
import { useRoving } from './Marks';
import { thumbnailName } from './names';

export interface Thumbnail {
  id: string;
  title: string;
  /** The document's kind as a word, with any short facts after it ("Contract · 4 pages"). */
  kind: string;
  /** Its state as a word with its stone ("Read", "Reading"), by the one map of status colours. */
  state?: { word: string; tone: 'green' | 'amber' | 'red' | 'grey' | 'ink' } | null;
  /** The language of its title, when it differs from the interface. */
  lang?: Locale;
  /** Its text is not shared with the reader: the page carries a lock in place of the file's icon. */
  locked?: boolean;
}

/** A page: a few lines where its text would be, and the file's icon. Decorative: the words beneath name it. */
function Page({ height, locked }: { height: number; locked?: boolean }) {
  const t = useTheme();
  const lines = Math.max(2, Math.floor((height - space[8]) / space[3]));
  return (
    <View aria-hidden style={{ height, borderRadius: radius.s, borderCurve: 'continuous', backgroundColor: t.c.fill, padding: space[3], gap: space[2], overflow: 'hidden' }}>
      <Icon icon={locked ? LockSimpleIcon : FileTextIcon} size={20} color={t.c.inkMutedOnFill} />
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={{ height: 4, borderRadius: 2, width: i === lines - 1 ? '55%' : '100%', backgroundColor: t.c.line }} />
      ))}
    </View>
  );
}

function Tile({ item, width, pageHeight }: { item: Thumbnail; width: number; pageHeight: number }) {
  return (
    <View style={{ width, gap: space[2] }}>
      <Page height={pageHeight} locked={item.locked} />
      <View style={{ gap: 2 }}>
        <Text variant="footnote" weight="600" numberOfLines={2} lang={item.lang} autoDirection>
          {item.title}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {item.kind}
        </Text>
        {item.state ? <Status tone={item.state.tone} label={item.state.word} /> : null}
      </View>
    </View>
  );
}

function Drawn({ items, width, drawing, onItemPress }: { items: readonly Thumbnail[]; width: number; drawing: Drawing; onItemPress?: (id: string) => void }) {
  const t = useTheme();
  const gap = space[3];
  const layout = layoutThumbnails({ count: items.length, width, drawing, gap });
  const roving = useRoving(items.length);
  return (
    // Tiles wrap in the reading direction on their own, so the first document sits at the start in Arabic too.
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {items.map((item, i) => {
        const tile = <Tile item={item} width={layout.tileWidth} pageHeight={layout.pageHeight} />;
        return (
          <View key={item.id} role="listitem">
            {onItemPress ? (
              // Named by what the tile shows, its title, kind and state, so what is heard matches what is seen (WCAG 2.5.3).
              <Press
                {...roving(i)}
                role="link"
                onPress={() => onItemPress(item.id)}
                style={({ hovered }) => ({ borderRadius: radius.m, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
              >
                {tile}
              </Press>
            ) : (
              <View accessible aria-label={thumbnailName({ m: t.m, locale: t.locale }, { title: item.title, kind: item.kind, state: item.state?.word })}>
                {tile}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function ThumbnailGrid({ items, title, onItemPress }: { items: readonly Thumbnail[]; title: string; onItemPress?: (id: string) => void }) {
  if (items.length === 0) return null;
  return (
    <Frame name={title} group>
      {(f) => <Drawn items={items} width={f.width} drawing={f.drawing} onItemPress={onItemPress} />}
    </Frame>
  );
}
