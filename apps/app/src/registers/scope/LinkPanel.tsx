import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, scopeCount, scopePageWords, slipDay } from '@almodeer/i18n';
import { Act, Go, Panel, useLook, Words } from '../../kit';
import { PickField } from '../../kit/parts/PickField';
import { useSaving } from '../../lib/useSaving';
import { Refused } from '../Refused';
import type { Back, ScopeActs, ScopeDeliverable, ScopeSeen } from './contract';

/** The milestone that a deliverable hangs on: a milestone of the plan, or a task where it has none of its own. */
export function LinkPanel({ seen: { today, work }, one, acts, onClose, onDone }: { seen: ScopeSeen; one: ScopeDeliverable; acts: Pick<ScopeActs, 'link' | 'unlink' | 'makeMilestone'>; onClose: () => void; onDone: (words: string, back: Back) => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).link;
  const [to, setTo] = useState(one.work?.id ?? null);
  const { busy, error, save } = useSaving();
  const same = one.work?.linked && one.work.id === to;
  const groups = [work.milestones, work.tasks].filter((these) => these.length > 0).map((these) => these.map(({ id, name }) => ({ id, words: name, record: true })));
  const make = () => save(async () => onDone(w.made, await acts.makeMilestone(one)));
  const makes = one.due ? interpolate(w.makeOn, { day: slipDay({ locale, today }, one.due) }) : w.makeBare;
  return (
    <Panel
      open
      fills={groups.length > 0}
      onClose={onClose}
      title={one.name}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          {groups.length ? (
            <Go wide waiting={busy} notYet={to && !same ? null : w.missing} onPress={() => save(async () => onDone(scopeCount(locale, w.linked, 1), await acts.link(one, to!)))}>
              {w.save}
            </Go>
          ) : (
            <Go wide waiting={busy} onPress={make}>
              {w.make}
            </Go>
          )}
        </>
      }
    >
      <View style={{ gap: 20 }}>
        {groups.length ? <PickField label={w.title} none={w.pick} help={w.help} chosen={to} onChoose={setTo} groups={groups} /> : [w.help, makes].map((words) => <Words key={words}>{words}</Words>)}
        {groups.length && !one.work?.linked ? (
          <View style={{ gap: 2 }}>
            <Act small waiting={busy} onPress={make}>
              {w.make}
            </Act>
            <Words as="note" tone="mute">
              {makes}
            </Words>
          </View>
        ) : null}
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
