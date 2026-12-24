import { Text } from 'react-native';
import { keepTogether } from '@almodeer/i18n';
import { domProps, isWeb, web } from '../../ui/web';
import { useLook } from '../look';
import type { Hit } from './runs';

/**
 * Words that were looked for, or that the reader was sent to: these stand in a line drawn round them. They may run over the end
 * of a fact's words, or of a line: the line is open there, and closes where they end.
 */
export function HitWords({ of, hit, at }: { of: string; hit: Hit; /** Where they start in the text. */ at: number }) {
  const { c } = useLook();
  const [first, last] = [at === hit.start, at + of.length === hit.end];
  const ends = { borderTopStartRadius: first ? 4 : 0, borderBottomStartRadius: first ? 4 : 0, borderTopEndRadius: last ? 4 : 0, borderBottomEndRadius: last ? 4 : 0 };
  const round = web({
    borderColor: c.ink,
    borderStyle: 'solid',
    borderBlockWidth: '1.5px',
    borderInlineStartWidth: first ? '1.5px' : 0,
    borderInlineEndWidth: last ? '1.5px' : 0,
    paddingInlineStart: first ? '2px' : 0,
    paddingInlineEnd: last ? '2px' : 0,
  });
  return (
    <Text {...domProps({ role: 'mark' })} style={[ends, hit.on ? (isWeb ? round : { backgroundColor: c.planned }) : { backgroundColor: c.fill }]}>
      {keepTogether(of)}
    </Text>
  );
}
