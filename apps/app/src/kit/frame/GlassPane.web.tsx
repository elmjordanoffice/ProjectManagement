import { useContext, useEffect, useLayoutEffect, useRef, type ComponentRef, type CSSProperties, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import { glassBend, glassEdges, glassFilter, glassGround, glassRim, liquidGlass } from '@almodeer/tokens';
import { lined } from '../edge';
import { useLook } from '../look';
import type { PaneProps, VeilProps } from './GlassPane';
import { LayersContext } from './growth';
import { followed } from './light';
import { useBend, useWhole } from './useBend';

/** How wide the rim is that faces the light. */
const RIM = 1.25;

/**
 * The ground of a pane on the web, in its layers: what is behind it blurred, bent at the edge, evened out and its colour
 * strengthened; a tint; the light along the edges; the shadow; and over the words, the rim that faces the light. They are
 * layers of their own beside the content, so what scrolls or changes in a pane leaves its glass where it is.
 */
export function Pane({ kind, radius, stands, round, style, inner, children, ...rest }: PaneProps) {
  const { appearance, c, float, plain, still, glass } = useLook();
  const moved = useContext(LayersContext);
  const ground = useRef<HTMLDivElement>(null);
  const words = useRef<ComponentRef<typeof View>>(null);
  const rim = useRef<HTMLDivElement>(null);
  const edged = stands !== 'whole';
  const bends = glassBend[kind];
  const bend = useBend(ground, radius, edged && !plain ? (bends?.parting ?? null) : null);
  const whole = useWhole(!bends && !plain);

  useLayoutEffect(() => moved?.([ground.current, words.current as unknown as HTMLElement | null, rim.current].filter((layer) => layer !== null)), [moved, edged, plain]);
  const turns = edged && !plain && !still;
  useEffect(() => (turns && rim.current ? followed(rim.current) : undefined), [turns]);

  // A sheet's glass goes on under the window's foot, so that no edge of it is seen there.
  const layer: CSSProperties = { position: 'absolute', inset: 0, bottom: stands === 'foot' ? -radius : 0, borderRadius: edged ? radius : 0, pointerEvents: 'none' };
  const behind = plain ? undefined : glassFilter(kind, appearance, bend ?? whole);
  return (
    <View {...rest} style={[round, style]}>
      <div
        ref={ground}
        aria-hidden
        data-glass={plain ? 'plain' : kind}
        style={{
          ...layer,
          background: plain ? c.glassPlain : glassGround(kind, appearance, glass),
          boxShadow: !edged ? undefined : plain ? `0 0 0 1px ${c.hair}, ${float}` : glassEdges(kind, appearance, stands === 'beside'),
          ...(edged ? (lined(1) as CSSProperties) : null),
          WebkitBackdropFilter: behind,
          backdropFilter: behind,
        }}
      />
      <View ref={words} style={inner}>
        {children}
      </View>
      {edged && !plain ? (
        <div
          ref={rim}
          aria-hidden
          style={{
            ...layer,
            padding: RIM,
            background: glassRim(appearance),
            WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
            WebkitMaskComposite: 'xor',
            mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
          }}
        />
      ) : null}
    </View>
  );
}

/** Panes side by side. */
export function GlassRow({ apart, style, ...rest }: ViewProps & { /** Between the pieces. */ apart: number }) {
  return <View {...rest} style={[{ flexDirection: 'row', gap: apart }, style]} />;
}

/** The page fading and blurring under a phone's bar. */
export function Veil({ ground, height }: VeilProps) {
  const { appearance, plain } = useLook();
  const across: CSSProperties = { position: 'absolute', top: 0, insetInline: 0, pointerEvents: 'none' };
  if (plain) return <div aria-hidden style={{ ...across, height, background: ground }} />;
  const fade = 'linear-gradient(#000 55%, transparent)';
  return <div aria-hidden data-glass="veil" style={{ ...across, height: height + 16, background: `linear-gradient(${ground} 10%, transparent)`, opacity: liquidGlass[appearance].veil, WebkitBackdropFilter: 'blur(6px)', backdropFilter: 'blur(6px)', WebkitMaskImage: fade, maskImage: fade }} />;
}

/** A browser finds by itself what is behind a pane. */
export const OverThePage = ({ children }: { children: ReactNode }) => children;
export const BehindGlass = OverThePage;
