import { useState } from 'react';
import { View } from 'react-native';
import { scopeCount, scopePageWords } from '@almodeer/i18n';
import { Act, Go, Panel, useLook, Words } from '../../kit';
import { PickField } from '../../kit/parts/PickField';
import { useSaving } from '../../lib/useSaving';
import { Refused } from '../Refused';
import type { Back, ScopeActs, ScopeDeliverable, ScopeSeen } from './contract';

/** The milestone that a deliverable hangs on: a milestone of the plan, or a task where it has none of its own. */
export function LinkPanel({ seen: { work }, one, acts, onClose, onDone }: { seen: ScopeSeen; one: ScopeDeliverable; acts: Pick<ScopeActs, 'link' | 'unlink'>; onClose: () => void; onDone: (words: string, back: Back) => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).link;
  const [to, setTo] = useState(one.work?.id ?? null);
  const { busy, error, save } = useSaving();
  const same = one.work?.linked && one.work.id === to;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={one.name}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} notYet={to && !same ? null : w.missing} onPress={() => save(async () => onDone(scopeCount(locale, w.linked, 1), await acts.link(one, to!)))}>
            {w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <PickField
          label={w.title}
          none={w.pick}
          help={w.help}
          chosen={to}
          onChoose={setTo}
          groups={[work.milestones.map(({ id, name }) => ({ id, words: name, record: true })), work.tasks.map(({ id, name }) => ({ id, words: name, record: true }))].filter((group) => group.length > 0)}
        />
        {one.work?.linkId ? (
          <Act small waiting={busy} onPress={() => save(async () => onDone(w.taken, await acts.unlink(one)))}>
            {w.take}
          </Act>
        ) : one.work?.linked ? (
          <Words as="note" tone="mute">
            {w.byContract}
          </Words>
        ) : null}
      </View>
    </Panel>
  );
}
