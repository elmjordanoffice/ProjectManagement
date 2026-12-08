/**
 * Plan → Scope and quality (docs/spaces-and-registers.md section 3.3): its views are Deliverables,
 * Changes and Benefits, each with its own address (`?view=`). This track builds Changes, the change
 * log, which is the managers' alone; the page lists the views it holds, and with one view it needs no
 * segmented control. Someone who may use none of its views is sent to Plan's home.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { PageHeader, Segmented } from '../ui';
import { PlusIcon } from '../ui/icons';
import { useChangeLog, useManagesProject } from './data';
import { ChangesView } from './ChangesView';

type ScopeView = 'changes';

export default function ScopeScreen() {
  const t = useTheme();
  const router = useRouter();
  const manages = useManagesProject();
  const [recording, setRecording] = useState(false);
  const log = useChangeLog();
  // With no request yet, the empty state holds the one main action.
  const empty = log.data?.log.length === 0;
  const views: { value: ScopeView; label: string }[] = manages ? [{ value: 'changes', label: t.m.money.changes.view }] : [];
  if (views.length === 0) return <Redirect href={'/plan' as Href} />;
  const view: ScopeView = 'changes';
  return (
    <View>
      <PageHeader compact title={t.m.money.nav.scope} count={t.m.money.changes.logTitle} main={empty ? undefined : { label: t.m.money.changes.record, icon: PlusIcon, onPress: () => setRecording(true) }} />
      {views.length > 1 ? (
        <View style={{ marginBottom: space[5] }}>
          <Segmented<ScopeView> label={t.m.money.nav.scope} value={view} views onChange={(v) => router.setParams({ view: v })} segments={views} />
        </View>
      ) : null}
      <ChangesView recordOpen={recording} onRecordOpen={setRecording} />
    </View>
  );
}
