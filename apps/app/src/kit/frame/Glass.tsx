import type { ReactNode, Ref } from 'react';
import { StyleSheet, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { corner, type GlassKind } from '@almodeer/tokens';
import { GlassGround } from '../Ground';
import { OnGlass } from '../look';
import type { TargetNode } from '../Target';
import { OffTile } from '../tiles/look';
import { Pane } from './GlassPane';

export { BehindGlass, GlassRow, OverThePage, Veil } from './GlassPane';

export interface GlassProps extends Omit<ViewProps, 'ref'> {
  /** What floats: it sets the tint, the blur and the colours of the words. */
  kind: GlassKind;
  radius: number;
  /**
   * A sheet stands on the window's foot, so it is round at its head alone. What covers the `whole` window has no edge. The
   * rail stands `beside` a white page, so it has the line and the shadow that the sidebar, lit from behind, does without.
   */
  stands?: 'foot' | 'whole' | 'beside';
  /** Where the pane stands and how large it is. How its content lies is `inner`. */
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
  children?: ReactNode;
  ref?: Ref<TargetNode>;
}

/**
 * A pane of liquid glass, the ground of whatever floats over a page and the one place that makes it: bars, menus, panels,
 * sheets and search. On an iPhone, an iPad and a Mac it is the system's own; on the web it is ours, and on Android too for the
 * bars over a page. For the rest there, and wherever less transparency or more contrast is asked for, it is a ground that
 * nothing has to be blurred for.
 *
 * Everything inside takes the colours that are read on glass. No pane goes in another: what is lit inside one, the place you
 * are in or a field, is a patch of `here` or `field`. Nothing round a pane may be half clear, clipped or masked, or there is
 * nothing behind it to show.
 */
export function Glass({ kind, radius, stands, inner, children, ...rest }: GlassProps) {
  const round: ViewStyle = stands === 'whole' ? {} : stands === 'foot' ? { borderTopStartRadius: radius, borderTopEndRadius: radius, ...corner } : { borderRadius: radius, ...corner };
  // What scrolls is cut at the pane's edge. A phone's bars hold what may stand over theirs: a number, a dot.
  const cut: ViewStyle | null = kind === 'side' || kind === 'panel' ? { overflow: 'hidden', ...round } : null;
  return (
    <Pane {...rest} kind={kind} radius={radius} stands={stands} round={round} inner={[styles.inner, cut, inner]}>
      <OnGlass kind={kind}>
        <OffTile>
          <GlassGround>{children}</GlassGround>
        </OffTile>
      </OnGlass>
    </Pane>
  );
}

const styles = StyleSheet.create({ inner: { flexGrow: 1, flexShrink: 1, minHeight: 0, minWidth: 0 } });
