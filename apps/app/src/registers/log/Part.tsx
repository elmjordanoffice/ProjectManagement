import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { RiskPageWords } from '@almodeer/i18n';
import { Demo, Facts, Heading, HEARD, NotSaved, useLook, Words } from '../../kit';
import { DeputyStone } from '../../ui';
import { httpStatus } from '../../lib/trpc';
import { useDraftingState } from '../data';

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

/** Whose words an entry or a change is in. Deputy's mark says it to the eye, so it is only heard, unless they were written by hand. */
export function InWordsOf({ who, byHand, drafts }: { who: 'deputy' | 'code' | 'plan'; byHand: boolean; /** A draft of an entry, or a change to one. */ drafts: boolean }) {
  const { m } = useLook();
  const { drafts: d, proposals: p } = m.registerPages;
  const deputy = who === 'deputy';
  const words = deputy ? (drafts ? d.byDeputy : p.fromDeputy) : drafts ? d.byCode : who === 'plan' ? p.fromPlan : p.fromCode;
  return (
    <View style={[{ marginTop: 4 }, deputy && !byHand ? HEARD : null]}>
      <Words as="note" tone="mute">
        {words} {deputy && byHand ? <Demo /> : null}
      </Words>
    </View>
  );
}

/** A draft of a register's own page: why it was drafted, and in whose words. */
export function Drafted({ of }: { of: { origin: string; why: string | null } }) {
  const state = useDraftingState().data;
  const deputy = of.origin === 'deputy';
  return (
    <View>
      {of.why ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'baseline' }}>
          {deputy ? <ByDeputy /> : null}
          <Words as="note" tone="mute" record="whole" style={{ flexShrink: 1 }}>
            {of.why}
          </Words>
        </View>
      ) : null}
      <InWordsOf who={deputy ? 'deputy' : 'code'} byHand={state?.visible === true && state.deputy.handWritten} drafts />
    </View>
  );
}
