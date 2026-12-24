/** Typed lines that weren't saved, each as it was written with why, and the two ways on. */
import { View } from 'react-native';
import { useLook } from '../kit/look';
import { Act, Acts, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import type { TypedLines } from './useTypedLines';
import { useSprintWords } from './useWork';

export function RefusedLines({ lines: { refused, again, drop } }: { lines: TypedLines }) {
  const { layout } = useLook();
  const w = useSprintWords('');
  const { records } = w;
  const small = layout !== 'phone';
  if (!refused.length) return null;
  return (
    <View role="list" style={{ gap: 14 }}>
      {refused.map(({ id, line, why }) => (
        <View key={id} role="listitem" style={{ gap: 4 }}>
          <Words record="whole" balance={false}>
            {line}
          </Words>
          <NotSaved why={why && why !== 'closed' ? why.words : records.closed} />
          <Acts>
            <Act small={small} said={`${records.again}: ${w.own(line)}`} onPress={() => again(id)}>
              {records.again}
            </Act>
            <Act small={small} said={`${records.drop}: ${w.own(line)}`} onPress={() => drop(id)}>
              {records.drop}
            </Act>
          </Acts>
        </View>
      ))}
    </View>
  );
}
