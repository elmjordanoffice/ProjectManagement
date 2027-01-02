import type { ViewStyle } from 'react-native';
import { web } from '../ui/web';

/**
 * A line that nobody sees until a system sets its own colours, as Windows' contrast themes do. Shadows and grounds are gone
 * then, and a line that was clear takes the colour of the words: so a button, a tile and the place you are in keep a shape.
 */
export const lined = (width = 1.5): ViewStyle => web({ outlineStyle: 'solid', outlineWidth: width, outlineColor: 'transparent', outlineOffset: -width });

/** For a ground that is itself what is read, a bar or the one of two that is on: a system that sets its own colours leaves it ours. */
export const OWN_INKS: ViewStyle = web({ forcedColorAdjust: 'none' });

/**
 * The line round a field, an answer or an outlined button. A browser rounds a border of 1.5 down to 1 and an app
 * takes its width from what is inside it; drawn as an inner shadow it is as wide as asked and moves nothing.
 */
export function edge(colour: string, width = 1.5): ViewStyle {
  return { boxShadow: `inset 0px 0px 0px ${width}px ${colour}`, ...lined(width) };
}
