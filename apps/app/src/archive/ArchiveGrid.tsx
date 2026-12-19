/**
 * The Files view's grid (docs/knowledge-and-archive.md sections 3.4 and 4.2): a tile per item with its
 * thumbnail (a PDF's first page or the picture, drawn once by the worker) or its kind's card, its title,
 * its kind and date, and its lifecycle chip. Two columns on a phone, four on a tablet, six on a computer.
 * Each tile is a link named by what it shows, so what is heard matches what is seen.
 */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { formatDate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Press, Text } from '../ui';
import { FileDocIcon, FilePdfIcon, FilePptIcon, FileTextIcon, FileXlsIcon, ImageIcon, LockSimpleIcon } from '../ui/icons';
import { fileUrl, type ArchiveItem } from './data';
import { LifecycleChip } from './LifecycleChip';
import { itemKind, itemTitle } from './words';

/** The icon of a file's kind, on the card a file without a thumbnail shows. */
export function kindIcon(item: Pick<ArchiveItem, 'contentType' | 'fileName' | 'type' | 'access'>) {
  if (item.access !== 'content') return LockSimpleIcon;
  const name = (item.fileName ?? '').toLowerCase();
  const type = item.contentType ?? '';
  if (type.startsWith('image/') || /\.(png|jpe?g|heic)$/.test(name)) return ImageIcon;
  if (type.includes('spreadsheet') || name.endsWith('.xlsx')) return FileXlsIcon;
  if (type.includes('presentation') || name.endsWith('.pptx')) return FilePptIcon;
  if (type.includes('wordprocessing') || name.endsWith('.docx')) return FileDocIcon;
  if (type === 'application/pdf' || name.endsWith('.pdf')) return FilePdfIcon;
  return FileTextIcon;
}

function Thumb({ item, link, height }: { item: ArchiveItem; link: string | undefined; height: number }) {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={{ height, borderRadius: radius.s, borderCurve: 'continuous', backgroundColor: t.c.fill, overflow: 'hidden', borderWidth: 1, borderColor: t.c.cardEdge }}
    >
      {link ? (
        <Image source={{ uri: fileUrl(link) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <View style={{ flex: 1, padding: space[3], gap: space[2] }}>
          <Icon icon={kindIcon(item)} size={22} color={t.c.inkMutedOnFill} />
          <Text variant="caption" tone="muted" numberOfLines={3} autoDirection>
            {itemTitle(t, item)}
          </Text>
        </View>
      )}
    </View>
  );
}

export function ArchiveGrid({
  items,
  thumbnails,
  onOpen,
  label,
}: {
  items: readonly ArchiveItem[];
  thumbnails: Record<string, string>;
  onOpen: (item: ArchiveItem) => void;
  label: string;
}) {
  const t = useTheme();
  const columns = t.layout === 'phone' ? 2 : t.layout === 'tablet' ? 4 : 6;
  const gap = space[3];
  const [width, setWidth] = useState(0);
  const tile = width > 0 ? Math.floor((width - gap * (columns - 1)) / columns) : 0;
  return (
    <View role="list" aria-label={label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {items.map((item) => {
        const title = itemTitle(t, item);
        const kind = itemKind(t, item);
        const date = formatDate(t.locale, item.datedOn, 'medium');
        const lifecycle = t.m.archive.lifecycle[item.lifecycle];
        const waits = item.waits ? t.m.archive.waitsForYou : null;
        return (
          <View key={`${item.type}:${item.id}`} role="listitem" style={{ width: tile || undefined, opacity: tile ? 1 : 0 }}>
            <Press
              role="link"
              aria-label={[title, kind, lifecycle, date, waits].filter(Boolean).join(', ')}
              onPress={() => onOpen(item)}
              style={({ hovered }) => ({ borderRadius: radius.m, padding: space[1], backgroundColor: hovered ? t.c.glassHover : 'transparent', gap: space[2] })}
            >
              <Thumb item={item} link={thumbnails[item.id]} height={t.layout === 'phone' ? 120 : 132} />
              <View style={{ gap: 4 }}>
                <Text variant="footnote" weight="600" numberOfLines={2} autoDirection>
                  {title}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {`${kind} · ${date}`}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                  <LifecycleChip lifecycle={item.lifecycle} />
                  {waits ? (
                    <View style={{ paddingHorizontal: space[2], minHeight: 22, justifyContent: 'center', borderRadius: radius.xs, borderWidth: 1, borderColor: t.c.ink }}>
                      <Text variant="caption" weight="600">
                        {waits}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Press>
          </View>
        );
      })}
    </View>
  );
}
