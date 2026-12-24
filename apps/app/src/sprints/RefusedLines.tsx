/** Typed lines that weren't saved, each as it was written with why, and the two ways on. */
import { View } from 'react-native';
import type { SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Act, Acts, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import type { TypedLines } from './useTypedLines';

export function RefusedLines({ lines: { refused, again, drop }, w }: { lines: TypedLines; w: SprintPageWords }) {
  const { layout } = useLook();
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
          <NotSaved why={why!} />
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
