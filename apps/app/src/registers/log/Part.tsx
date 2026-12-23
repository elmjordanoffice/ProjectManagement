import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { RiskPageWords } from '@almodeer/i18n';
import { Heading, NotSaved, useLook, Words } from '../../kit';
import { DeputyStone } from '../../ui';
import { httpStatus } from '../../lib/trpc';

/** A part of an entry: its name, and what it holds. The space over it is the same for every one. */
export function Part({ title, end, children }: { title: string; end?: ReactNode; children: ReactNode }) {
  const { layout } = useLook();
  return (
    <View style={{ marginTop: layout === 'phone' ? 36 : 44 }}>
      <Heading size="name" end={end}>
        {title}
      </Heading>
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

/** Something written on an entry, its label over it, in the writer's own words and direction. */
export function Written({ label, children }: { label: string; children: string }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Words as="note" tone="mute">
        {label}
      </Words>
      <Words record="whole">{children}</Words>
    </View>
  );
}

/** A change to an entry that wasn't kept: why, and what to do where someone else changed it first. */
export function Failed({ error, w, why = w.changedNow }: { error: unknown; w: RiskPageWords; why?: string }) {
  if (!error) return null;
  return (
    <View style={{ marginTop: 10 }}>
      <NotSaved error={error} why={httpStatus(error) === 409 ? why : undefined} />
    </View>
  );
}

/** Deputy's mark beside its words, at its own size however large the words are. */
export const ByDeputy = ({ size = 14 }: { size?: number }) => (
  <View style={{ flexShrink: 0 }}>
    <DeputyStone size={size} />
  </View>
);
