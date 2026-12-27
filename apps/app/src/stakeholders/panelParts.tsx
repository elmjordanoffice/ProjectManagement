import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { StakeholderPageWords } from '@almodeer/i18n';
import { Act, Acts, Field, Go, NotSaved, Panel, Second, useLook, useTell, Words } from '../kit';
import { httpStatus } from '../lib/trpc';
import type { Kept, StakeActs } from './useStakes';

/** Why a change wasn't kept, where the server says more than that; `changed` is what somebody else changed first, where the panel can name it. */
export function Refused({ error, w, changed = w.changed }: { error: unknown; w: StakeholderPageWords; changed?: string | undefined }) {
  const { m } = useLook();
  if (!error) return null;
  return <NotSaved error={error} why={httpStatus(error) === 409 ? changed : httpStatus(error) === 400 ? m.contractErrors.invalid : undefined} />;
}

/** One thing the record holds, under its name. Nothing where it holds none. */
export function Said({ label, children, whole = true }: { label: string; children: ReactNode; whole?: boolean }) {
  if (!children) return null;
  return (
    <View style={{ gap: 2 }}>
      <Words as="note" tone="mute" heading={3}>
        {label}
      </Words>
      {typeof children === 'string' ? <Words {...(whole ? { record: 'whole' as const } : null)}>{children}</Words> : children}
    </View>
  );
}

/** A question of a form whose answers are pressed. */
export function Asks({ label, help, error, under, children }: { label: string; help?: string; error?: string | null; under?: ReactNode; children: ReactNode }) {
  return (
    <View>
      <View aria-hidden style={{ marginBottom: 8 }}>
        <Words as="note" weight="600">
          {label}
        </Words>
      </View>
      {children}
      {error ? (
        <Words as="note" weight="600" tone="lateInk" style={{ marginTop: 6 }}>
          {error}
        </Words>
      ) : help ? (
        <Words as="note" tone="mute" style={{ marginTop: 6 }}>
          {help}
        </Words>
      ) : null}
      {under}
    </View>
  );
}

/** Confirming a draft, at the foot of its panel. */
export function Confirms({ of, w, acts }: { of: Kept; w: StakeholderPageWords; acts: StakeActs }) {
  const tell = useTell();
  const { confirm } = acts;
  const { isPending, error } = confirm.of(of.id);
  return (
    <View style={{ gap: 10 }}>
      <Refused error={error} w={w} />
      <Go wide waiting={isPending} onPress={() => confirm.mutate(of, { onSuccess: () => tell(w.confirmed) })}>
        {w.confirm}
      </Go>
    </View>
  );
}

/** What can be done about a record, at the end of its panel. */
export function Ways({ draft, w, correct, children, onCorrect, onAside }: { draft: boolean; w: StakeholderPageWords; correct: string; children?: ReactNode; onCorrect: () => void; onAside: () => void }) {
  return (
    <Acts>
      {children}
      <Act onPress={onCorrect}>{correct}</Act>
      <Act onPress={onAside}>{draft ? w.notThis : w.aside.act}</Act>
    </Acts>
  );
}

/** Sets a record aside, with why where somebody says it. */
export function AsidePanel({ of, name, w, acts, onClose, onDone }: { of: Kept; name: string; w: StakeholderPageWords; acts: StakeActs; onClose: () => void; onDone: () => void }) {
  const [why, setWhy] = useState('');
  const { aside } = acts;
  const { isPending, error } = aside.of(of.id);
  const press = () => aside.mutate({ ...of, reason: why.trim() || null }, { onSuccess: onDone });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.aside.title}
      about={name}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={error} w={w} />
          <Second wide waiting={isPending} onPress={press}>
            {w.aside.act}
          </Second>
        </View>
      }
    >
      <View style={{ gap: 18, paddingBottom: 12 }}>
        <Words record="whole" weight="600">
          {name}
        </Words>
        <Words tone="mute">{w.aside.body}</Words>
        <Field kind="lines" label={w.aside.why} value={why} onChange={(v) => setWhy(v.slice(0, 500))} />
      </View>
    </Panel>
  );
}
