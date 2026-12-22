import { useContext, useEffect, useLayoutEffect, useRef, type ComponentRef, type CSSProperties } from 'react';
import { View, type ViewProps } from 'react-native';
import { glassBend, glassEdges, glassFilter, glassRim, glassSheen, liquidGlass } from '@almodeer/tokens';
import { useLook } from '../look';
import type { PaneProps, VeilProps } from './GlassPane';
import { GrowthContext } from './growth';
import { followed } from './light';
import { useBend } from './useBend';

/** How wide the rim is that faces the light. */
const RIM = 1.25;

/**
 * The ground of a pane on the web, in its layers: what is behind it blurred, bent at the edge, evened out and its colour
 * strengthened; a tint; the light along the edges; the shadow; and over the words, the rim that faces the light. They are
 * layers of their own beside the content, so what scrolls or changes in a pane leaves its glass where it is.
 */
export function Pane({ kind, radius, stands, round, style, inner, children, ...rest }: PaneProps) {
  const { appearance, c, float, plain, still } = useLook();
  const grows = useContext(GrowthContext);
  const ground = useRef<HTMLDivElement>(null);
  const words = useRef<ComponentRef<typeof View>>(null);
  const rim = useRef<HTMLDivElement>(null);
  const edged = stands !== 'whole';
  const bend = useBend(ground, radius, edged && !plain ? (glassBend[kind]?.parting ?? null) : null);

  useLayoutEffect(() => {
    if (!grows) return;
    for (const layer of [ground.current, words.current as unknown as HTMLElement | null, rim.current]) layer?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: grows, easing: 'ease-out' });
  }, [grows]);
  const turns = edged && !plain && !still;
  useEffect(() => (turns && rim.current ? followed(rim.current) : undefined), [turns]);

  // A sheet's glass goes on under the window's foot, so that no edge of it is seen there.
  const layer: CSSProperties = { position: 'absolute', inset: 0, bottom: stands === 'foot' ? -radius : 0, borderRadius: edged ? radius : 0, pointerEvents: 'none' };
  const behind = plain ? undefined : glassFilter(kind, appearance, bend);
  // A wide blur thins out towards the window's edges and what is behind would show there as it is, so what covers the whole window blurs it once before.
  const first = edged || plain ? undefined : 'blur(8px)';
  return (
    <View {...rest} style={[round, style]}>
      {first ? <div aria-hidden style={{ ...layer, WebkitBackdropFilter: first, backdropFilter: first }} /> : null}
      <div
        ref={ground}
        aria-hidden
        data-glass={plain ? 'plain' : kind}
        style={{
          ...layer,
          background: plain ? c.glassPlain : `${glassSheen(appearance)}, ${liquidGlass[appearance].panes[kind].tint}`,
          boxShadow: !edged ? undefined : plain ? `0 0 0 1px ${c.hair}, ${float}` : glassEdges(kind, appearance),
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
  const { plain } = useLook();
  const across: CSSProperties = { position: 'absolute', top: 0, insetInline: 0, pointerEvents: 'none' };
  if (plain) return <div aria-hidden style={{ ...across, height, background: ground }} />;
  const fade = 'linear-gradient(#000 55%, transparent)';
  return <div aria-hidden style={{ ...across, height: height + 16, background: `linear-gradient(${ground} 10%, transparent)`, opacity: 0.72, WebkitBackdropFilter: 'blur(6px)', backdropFilter: 'blur(6px)', WebkitMaskImage: fade, maskImage: fade }} />;
}
