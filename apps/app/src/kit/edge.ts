import type { ViewStyle } from 'react-native';

/**
 * The line round a field, an answer or an outlined button. A browser rounds a border of 1.5 down to 1 and an app
 * takes its width from what is inside it; drawn as an inner shadow it is as wide as asked and moves nothing.
 */
export function edge(colour: string, width = 1.5): Pick<ViewStyle, 'boxShadow'> {
  return { boxShadow: `inset 0px 0px 0px ${width}px ${colour}` };
}
