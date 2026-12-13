/**
 * A page's main action on a phone, as a labelled button at the foot of the screen, within thumb reach
 * (docs/delivery-and-agile.md section 6.2; docs/design-system.md section 9): a solid bar that stays above
 * the tab bar while the page scrolls under it, with the page's rarer actions, if any, in a "⋯" menu
 * beside the button. Elsewhere it draws nothing, since wider screens keep the main action in the
 * page's header. The page shows it last, after everything it holds, so the bar never covers the last row
 * once the page has scrolled to its end.
 */
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, MoreActions, web, type IconComponent, type MoreAction } from '../ui';
import { TAB_BAR_HEIGHT } from './TabBar';

export interface FootActionProps {
  /** The main action, labelled; none leaves the bar to the "⋯" menu alone. */
  main?: { label: string; icon?: IconComponent; onPress: () => void; loading?: boolean; disabled?: boolean } | null;
  /** The page's other actions, in a "⋯" menu named by `moreLabel`, such as "More for Release 1". */
  more?: readonly MoreAction[];
  moreLabel?: string;
}

export function FootAction({ main, more = [], moreLabel }: FootActionProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  if (t.layout !== 'phone' || (!main && more.length === 0)) return null;
  return (
    <View
      testID="foot-action"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          marginTop: space[2],
          padding: space[3],
          borderRadius: radius.l,
          backgroundColor: t.c.card,
          borderWidth: 1,
          borderColor: t.c.cardEdge,
          zIndex: 2,
        },
        // It stays above the floating tab bar, which sits over the bottom of a phone's screen.
        web({ position: 'sticky', bottom: insets.bottom + TAB_BAR_HEIGHT + space[4] }),
      ]}
    >
      <View style={{ flex: 1 }}>
        {main ? <Button label={main.label} icon={main.icon} variant="primary" block loading={main.loading} disabled={main.disabled} onPress={main.onPress} /> : null}
      </View>
      {more.length > 0 ? <MoreActions label={moreLabel ?? ''} actions={more} /> : null}
    </View>
  );
}
