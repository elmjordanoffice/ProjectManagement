import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from './Button';
import { ListBulletsIcon, SquaresFourIcon } from './icons';

/**
 * Whether a page shows its visual or, one tap deeper, the same things as a list (docs/redesign.md
 * section 3; docs/design-system.md section 14.5, "Show as a list"). The choice lives in the address,
 * so a link or a reload opens the list.
 */
export function useShowAsList(): boolean {
  const params = useLocalSearchParams<{ as?: string }>();
  return params.as === 'list';
}

/** The button that turns a page's visual into its list and back, at the end of the row above them. */
export function ShowAsList({ list, toList, toVisual }: { list: boolean; toList: string; toVisual: string }) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
      <Button
        label={list ? toVisual : toList}
        variant="quiet"
        size="small"
        icon={list ? SquaresFourIcon : ListBulletsIcon}
        onPress={() => router.setParams({ as: list ? undefined : 'list' })}
      />
    </View>
  );
}
