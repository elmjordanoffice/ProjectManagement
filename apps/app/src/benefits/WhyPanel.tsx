import { View } from 'react-native';
import { BENEFIT_LIMITS } from '@almodeer/domain';
import { Brought } from '../drafts/Brought';
import { useDraft } from '../drafts/useDraft';
import { Field, Go, Panel, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { NotDone } from './NotDone';

export interface WhyPanelProps {
  /** The step it is, on which record: what is written stays there until it is kept. */
  of: string;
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
export function WhyPanel({ of, title, name, body, label, missing, action, onSave, onClose }: WhyPanelProps) {
  const { layout } = useLook();
  const draft = useDraft('benefitReason', of, '');
  const why = draft.written;
  const { busy, error, save } = useSaving();
  const words = why.trim() || null;
  return (
    <Panel
      open
      fills={layout === 'phone'}
      onClose={onClose}
      title={title}
      about={name}
      foot={
        <>
          {error ? <NotDone error={error} /> : null}
          <Go wide waiting={busy} notYet={missing && !words ? missing : null} onPress={() => save(() => onSave(words).then(draft.letGo))}>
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
        <Brought of={draft} />
        <Field label={label} kind="lines" value={why} onChange={(typed) => draft.write(typed.slice(0, BENEFIT_LIMITS.reason))} />
      </View>
    </Panel>
  );
}
