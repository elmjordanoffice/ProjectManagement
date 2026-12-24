import Constants from 'expo-constants';
import { View } from 'react-native';
import { frameWords, interpolate } from '@almodeer/i18n';
import { Panel, useLook, Words } from '../kit';
import type { PanelProps } from '../kit/parts/contract';
import { useSession } from '../state/session';
import { DeputyStone } from '../ui/DeputyStone';
import { Logo } from './Logo';

/**
 * What Deputy does, worded for the reader: a team member hears only what it does for them (drafting their progress updates),
 * and a client or vendor representative that it is the project team's assistant and does nothing on their behalf. Everyone
 * else hears what it does on the project.
 */
function useDeputyText(): string[] {
  const { m } = useLook();
  const { project, projectRole } = useSession();
  const d = m.deputy;
  if (!project) return [d.intro, d.promise];
  if (projectRole === 'team') return [d.teamIntro, d.teamNotYet, d.promise];
  if (projectRole === 'client_rep' || projectRole === 'vendor_rep') return [d.guestIntro, d.guestNotYet];
  return [d.intro, d.notYet, d.promise];
}

/** What Almodeer is, and what Deputy does and never does: from Settings, and from Deputy's panel. */
export function AboutPanel({ open, back, onClose }: Pick<PanelProps, 'open' | 'back' | 'onClose'>) {
  const { locale, m, scale } = useLook();
  const deputy = useDeputyText();
  return (
    <Panel open={open} back={back} onClose={onClose} title={m.about.title}>
      <View style={{ gap: 12, alignItems: 'flex-start' }}>
        <Logo width={locale === 'ar' ? 128 : 176} />
        <Words>{m.about.body}</Words>
        <Words as="small" tone="mute">
          {interpolate(m.about.version, { version: Constants.expoConfig?.version ?? '' })}
        </Words>
      </View>
      <View style={{ gap: 10, marginTop: 28 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <DeputyStone size={14 * Math.min(scale, 1.6)} />
          <Words weight="600" heading={3}>
            {frameWords(locale).deputy.how}
          </Words>
        </View>
        {deputy.map((words) => (
          <Words key={words}>{words}</Words>
        ))}
      </View>
    </Panel>
  );
}
