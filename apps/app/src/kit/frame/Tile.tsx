import { Text, View } from 'react-native';
import { corner, corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { BuildingsIcon, StackIcon } from '../../ui/icons';
import { useLook } from '../look';
import type { Around } from './contract';

/** What the frame stands round, in a square of 40: a project's initials, or a sign for all of them or for the organisation. */
export function Tile({ around }: { around: Around | null }) {
  const { c, letters } = useLook();
  const { fontFamily } = letters('small', { weight: '600', script: 'en' });
  return (
    <View aria-hidden style={{ width: 40, height: 40, borderRadius: corners.field, ...corner, backgroundColor: around ? c.faceUs : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      {around?.kind === 'project' ? (
        <Text allowFontScaling={false} style={{ fontFamily, fontSize: 13.6, lineHeight: 17, color: c.onFaceUs }}>
          {around.initials}
        </Text>
      ) : around ? (
        <Icon icon={around.kind === 'projects' ? StackIcon : BuildingsIcon} size={22} color={c.onFaceUs} />
      ) : null}
    </View>
  );
}
