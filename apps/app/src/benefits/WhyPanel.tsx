import { useState } from 'react';
import { View } from 'react-native';
import { BENEFIT_LIMITS } from '@almodeer/domain';
import { Field, Go, Panel, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { NotDone } from './NotDone';

export interface WhyPanelProps {
  title: string;
  /** The benefit it is about. */
  name: string;
  body?: string | undefined;
  label: string;
  /** What is said while the reason that is asked for isn't there. Nothing where a reason only helps. */
  missing?: string | undefined;
  action: string;
  onSave: (why: string | null) => Promise<void>;
  onClose: () => void;
}

/** One step that is kept with a person's reason: a verdict, setting a benefit aside, saying that what it lacks is fine. */
export function WhyPanel({ title, name, body, label, missing, action, onSave, onClose }: WhyPanelProps) {
  const { layout } = useLook();
  const [why, setWhy] = useState('');
  const { busy, error, save } = useSaving();
  const words = why.trim() || null;
  return (
    <Panel
      open
      fills={layout === 'phone'}
      onClose={onClose}
      title={title}
      foot={
        <>
          {error ? <NotDone error={error} /> : null}
          <Go wide waiting={busy} notYet={missing && !words ? missing : null} onPress={() => save(() => onSave(words))}>
            {action}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <View style={{ gap: 6 }}>
          <Words weight="600" record="whole">
            {name}
          </Words>
          {body ? <Words tone="mute">{body}</Words> : null}
        </View>
        <Field label={label} kind="lines" value={why} onChange={(typed) => setWhy(typed.slice(0, BENEFIT_LIMITS.reason))} />
      </View>
    </Panel>
  );
}
