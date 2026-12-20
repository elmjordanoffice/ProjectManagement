/**
 * Benefit links (docs/design-system.md section 14.4): each benefit joined to the deliverables it
 * rests on, benefits in a column on the start side and deliverables on the end side, joined by the
 * chains' connectors. Neutral. A box grows to hold its whole name, since a name is never cut short. On a
 * phone each benefit lists its deliverables beneath it. A benefit or a deliverable opens it.
 */
import { PixelRatio, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { LABEL_SLACK, layoutBenefitLinks, MARK, rowHeight, STROKE, wrappedLines, type Dir, type Drawing } from '@almodeer/charts';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { Frame, LTR, ltrStyle, Place } from './Frame';
import { MarkTargets, useRoving } from './Marks';

export interface BenefitNode {
  id: string;
  label: string;
  /** The keys of the deliverables it rests on. */
  restsOn: string[];
}

export interface DeliverableNode {
  key: string;
  label: string;
}

/** The phone's drawing: each benefit as a row parted by hairlines, with the deliverables it rests on as its one second line. */
function List({ benefits, deliverables, onBenefitPress }: { benefits: readonly BenefitNode[]; deliverables: readonly DeliverableNode[]; onBenefitPress?: (id: string) => void }) {
  const t = useTheme();
  const roving = useRoving(benefits.length);
  const names = new Map(deliverables.map((d) => [d.key, d.label]));
  return (
    <View role="list">
      {benefits.map((b, i) => {
        const on = b.restsOn.map((k) => names.get(k) ?? k);
        return (
          <View key={b.id} role="listitem">
            {i > 0 ? <View aria-hidden style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.c.line }} /> : null}
            <Press
              {...roving(i)}
              role="button"
              aria-label={on.length ? `${b.label}: ${on.join(', ')}` : `${b.label}: ${t.m.registerPages.benefits.restsOnNothing}`}
              onPress={() => onBenefitPress?.(b.id)}
              disabled={!onBenefitPress}
              style={({ hovered }) => ({ paddingVertical: space[2] + 2, gap: 2, minHeight: 44, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
            >
              <Text variant="footnote" weight="600" autoDirection>
                {b.label}
              </Text>
              <Text variant="footnote" tone="muted" autoDirection>
                {on.length ? on.join(t.locale === 'ar' ? '، ' : ', ') : t.m.registerPages.benefits.restsOnNothing}
              </Text>
            </Press>
          </View>
        );
      })}
    </View>
  );
}

function Columns({ benefits, deliverables, width, dir, onBenefitPress, onDeliverablePress }: { benefits: readonly BenefitNode[]; deliverables: readonly DeliverableNode[]; width: number; dir: Dir; onBenefitPress?: (id: string) => void; onDeliverablePress?: (key: string) => void }) {
  const t = useTheme();
  const row = rowHeight(t.touch) + space[3];
  const labels = new Map([...benefits.map((b) => [b.id, b.label] as const), ...deliverables.map((d) => [d.key, d.label] as const)]);
  // How tall a box is for its whole name at the person's text size: its lines, from a width estimate given the labels' slack, and its padding.
  const scale = Platform.OS === 'web' ? 1 : PixelRatio.getFontScale();
  const text = t.text('footnote');
  const heightOf = (key: string, column: number) => wrappedLines(labels.get(key) ?? '', text.fontSize * scale, (column - space[6]) / LABEL_SLACK) * text.lineHeight * scale + space[3];
  const layout = layoutBenefitLinks({ benefits, deliverables: deliverables.map((d) => d.key), width, row, dir, heightOf });
  const restsOn = (key: string) => benefits.filter((b) => b.restsOn.includes(key)).map((b) => b.label);
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute' }}>
        {layout.links.map((l, i) => (
          <Path key={`${l.from}-${l.to}-${i}`} d={l.path} fill="none" stroke={t.c.inkMuted} strokeWidth={STROKE.connector} />
        ))}
        {[...layout.benefits, ...layout.deliverables].map((b) => (
          <Rect key={b.key} x={b.x} y={b.y} width={b.width} height={b.height} rx={MARK.boxRadius} fill={t.c.fill} />
        ))}
      </Svg>
      {[...layout.benefits, ...layout.deliverables].map((b) => (
        // Benefits and deliverables are people's own words: each runs in its own direction, so an English
        // benefit on an Arabic page keeps its full stop at its end.
        <Place key={`t${b.key}`} style={{ top: b.y, height: b.height, start: b.x + space[3], width: b.width - space[6], justifyContent: 'center' }}>
          <Text variant="footnote" weight="500" autoDirection style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {labels.get(b.key) ?? ''}
          </Text>
        </Place>
      ))}
      <MarkTargets
        marks={[
          ...layout.benefits.map((b) => {
            const node = benefits.find((x) => x.id === b.key)!;
            const on = node.restsOn.map((k) => labels.get(k) ?? k);
            return { key: b.key, label: on.length ? `${node.label}: ${on.join(', ')}` : node.label, x: b.x, y: b.y, width: b.width, height: b.height, onPress: () => onBenefitPress?.(b.key) };
          }),
          ...layout.deliverables.map((d) => ({
            key: d.key,
            label: restsOn(d.key).map((benefit) => interpolate(t.m.registerPages.benefits.linkName, { benefit, deliverable: labels.get(d.key) ?? '' })).join('; '),
            x: d.x,
            y: d.y,
            width: d.width,
            height: d.height,
            onPress: () => onDeliverablePress?.(d.key),
          })),
        ]}
      />
    </View>
  );
}

function Drawn(props: { benefits: readonly BenefitNode[]; deliverables: readonly DeliverableNode[]; width: number; drawing: Drawing; dir: Dir; onBenefitPress?: (id: string) => void; onDeliverablePress?: (key: string) => void }) {
  if (props.drawing === 'phone' || props.deliverables.length === 0) return <List benefits={props.benefits} deliverables={props.deliverables} onBenefitPress={props.onBenefitPress} />;
  return <Columns {...props} />;
}

export function BenefitLinks({
  benefits,
  deliverables,
  title,
  summary,
  onBenefitPress,
  onDeliverablePress,
}: {
  benefits: readonly BenefitNode[];
  deliverables: readonly DeliverableNode[];
  title: string;
  summary: string;
  onBenefitPress?: (id: string) => void;
  onDeliverablePress?: (key: string) => void;
}) {
  return (
    <Frame name={`${title} ${summary}`} group>
      {(f) => <Drawn benefits={benefits} deliverables={deliverables} width={f.width} drawing={f.drawing} dir={f.dir} onBenefitPress={onBenefitPress} onDeliverablePress={onDeliverablePress} />}
    </Frame>
  );
}
