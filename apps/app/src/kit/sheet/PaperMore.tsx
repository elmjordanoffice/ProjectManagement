import { View } from 'react-native';
import { paperWords } from '@almodeer/i18n';
import { DotsThreeIcon } from '../../ui/icons';
import { useLook } from '../look';
import type { MenuWay } from '../parts/contract';
import { Menu } from '../parts/Menu';
import { Tool } from '../parts/Tools';

/** What is rarely needed of a paper, behind three dots in its line and level with it. Nothing where there is nothing. */
export function PaperMore({ groups }: { groups: readonly (readonly MenuWay[])[] }) {
  const { locale } = useLook();
  const label = paperWords(locale).more;
  const full = groups.filter((g) => g.length);
  if (!full.length) return null;
  return (
    <View>
      <Menu label={label} button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={label} opens={opens} onPress={onPress} />} groups={full} />
    </View>
  );
}
