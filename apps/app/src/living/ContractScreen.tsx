/**
 * Plan → Contract (docs/spaces-and-registers.md section 3.3): the contract's dates, with About the
 * contract, which step 3a built as Commitments → Contract dates and which are the managers' to keep.
 * Its views, What we committed to and Payments, join it with the registers; until then Dates is its
 * one view, so it has no segmented control. Someone else asking for it opens Plan's home, which lists
 * what they may use.
 */
import { View } from 'react-native';
import { Redirect, type Href } from 'expo-router';
import { space } from '@almodeer/tokens';
import { usePlanLive } from '../plan/data';
import { useTheme } from '../theme/ThemeProvider';
import { PageHeader } from '../ui';
import { useManages } from './data';
import { DatesView } from './DatesView';

export default function ContractScreen() {
  const t = useTheme();
  const manages = useManages();
  // The dates follow the Schedule and the contract's issues, so they are fetched again when either changes.
  usePlanLive();
  if (!manages) return <Redirect href={'/plan' as Href} />;
  return (
    <View style={{ gap: space[4] }}>
      {/* A working page: the compact title, so the dates start higher (UX-62). */}
      <PageHeader compact title={t.m.nav.contract} />
      <DatesView />
    </View>
  );
}
