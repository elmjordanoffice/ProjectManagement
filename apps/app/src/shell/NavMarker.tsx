import { useCallback, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { corner } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { useMarkerSlide, type Rect } from '../ui';
import { markerPath, spanFromStart, type MarkerPath } from '../ui/moves';

export interface NavMarker {
  /** onLayout for the track the items sit on, the box the marker is drawn in. */
  onTrackLayout: (e: LayoutChangeEvent) => void;
  /** Each item reports where its face sits on the track. */
  report: (key: string, box: Rect) => void;
  /**
   * Whether the marker carries the current item's orange fill. It starts to once the person first
   * moves; until then the current item fills itself, because the marker is drawn a frame after it is
   * measured and carrying the fill from the start would leave that frame without it. Under reduced
   * motion it never does.
   */
  carried: boolean;
  axis: 'x' | 'y';
  rect: Rect | null;
  track: { width: number; height: number };
  style: ReturnType<typeof useMarkerSlide>;
}

const same = (a: Rect | undefined, b: Rect) => !!a && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/**
 * The orange fill of the current place in the rail and a sub-page row, which slides to the new place
 * when the person moves (`moves.markerSlide`, docs/design-system.md section 7). Under reduced motion
 * nothing slides: the current item holds the fill itself and it changes at once. `place` is null
 * where nothing on the track is current, such as on Settings.
 */
export function useNavMarker(place: string | null, axis: 'x' | 'y' = 'x'): NavMarker {
  const t = useTheme();
  const [track, setTrack] = useState({ width: 0, height: 0 });
  const [laid, setLaid] = useState<Partial<Record<string, Rect>>>({});
  const path = useRef<MarkerPath>({ start: null, moved: false });
  // Once the person has moved from one place to another the marker carries the fill for good, decided
  // in this render so the new place never fills itself alongside the marker for a frame.
  path.current = markerPath(path.current, place);
  // Under reduced motion the current item always fills itself and the fill moves at once, so its
  // label never stands for a moment on the bare track while the marker fades through.
  const rect = (place && laid[place]) || null;
  const length = axis === 'x' ? track.width : track.height;
  const style = useMarkerSlide(place, rect && length > 0 ? spanFromStart(rect, length, axis, t.isRTL) : null, axis);
  const onTrackLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setTrack((was) => (was.width === width && was.height === height ? was : { width, height }));
  }, []);
  const report = useCallback((key: string, box: Rect) => setLaid((was) => (same(was[key], box) ? was : { ...was, [key]: box })), []);
  return { onTrackLayout, report, carried: path.current.moved && !t.prefs.reduceMotion, axis, rect, track, style };
}

/** The marker itself: put it first inside the track, before the items it slides beneath. `colour` is the accent unless the row marks its current item more quietly. */
export function NavMarkerFill({ marker, radius, colour }: { marker: NavMarker; radius: number; colour?: string }) {
  const t = useTheme();
  const { rect, axis, track } = marker;
  if (!rect || !marker.carried) return null;
  // Across the track the marker sits where its item does; onLayout measures from the left in
  // either direction, so on a right-to-left track the start edge is measured from the right.
  const across =
    axis === 'x'
      ? { start: 0, top: rect.y, height: rect.height }
      : { top: 0, start: t.isRTL ? track.width - rect.x - rect.width : rect.x, width: rect.width };
  return (
    <Animated.View
      aria-hidden
      testID="nav-mark"
      style={[{ position: 'absolute', ...across, borderRadius: radius, ...corner, backgroundColor: colour ?? t.c.accent, pointerEvents: 'none' }, marker.style]}
    />
  );
}
