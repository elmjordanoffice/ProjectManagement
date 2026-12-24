/** What the sprint is for: written where it stands, on a line of its own, and kept as the hand leaves it. Those who don't plan read it. */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { textDirection, type SprintPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useLook } from '../kit/look';
import { Act, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { domProps, web } from '../ui/web';
import type { PlanningPage } from './data';
import { useSave } from './useWork';

const MOST = 300;

export function GoalLine({ sprint, may, projectId, w }: { sprint: NonNullable<PlanningPage['sprint']>; may: boolean; projectId: string; w: SprintPageWords }) {
  const { c, dir, rtl, focusRing, letters } = useLook();
  const client = useTRPCClient();
  const save = useSave();
  const [on, setOn] = useState(false);
  const p = w.planning.goal;
  const kept = sprint.goal ?? '';
  // What somebody else writes meanwhile stays, and stands under what the person wrote over it.
  const correction = useCorrection('sprintGoal', sprint.id, sprint.version, { goal: kept });
  const value = correction.draft.goal;
  const stands = useStands(correction, { goal: { label: w.of(p.name, sprint), said: kept } });
  /** The version the last one was sent over. */
  const over = useRef<number | null>(null);
  const theirs = correction.clashes.length > 0;
  /** Over somebody else's, only once it is pressed: leaving the line keeps nothing in that case. */
  const keep = (pressed = false) => {
    const goal = value.trim();
    if (save.busy) return;
    if (goal === kept) return correction.done();
    if (theirs && !pressed) return;
    over.current = sprint.version;
    save.run(() => client.sprints.setGoal.mutate({ projectId, sprintId: sprint.id, version: correction.version, goal: goal || null }), p.saved, () => correction.saved({ goal: value }), correction.refused);
  };
  // What was written while the last one was on its way goes after it.
  const next = useEffectEvent(() => {
    if (!on && !save.error && over.current !== null && sprint.version > over.current && value.trim() !== kept) keep();
  });
  useEffect(() => next(), [save.busy, sprint.version]);
  if (!may)
    return (
      <View style={{ paddingTop: 10, paddingBottom: 12, borderBottomWidth: 1, borderColor: c.hair }}>
        <Words record={kept ? 'whole' : undefined} weight={kept ? '500' : undefined} tone={kept ? 'ink' : 'mute'} balance={false}>
          {kept || p.none}
        </Words>
      </View>
    );
  const side = value ? textDirection(value, dir) : dir;
  const text = letters('body', { weight: value ? '500' : '400' });
  return (
    <View style={{ gap: 8 }}>
      <View style={{ paddingBottom: on ? 0 : focusRing - 1.5, borderBottomWidth: on ? focusRing : 1.5, borderColor: on ? c.focus : c.control }}>
        <TextInput
          value={value}
          onChangeText={(words) => correction.set({ goal: words.replace(/\n/g, ' ').slice(0, MOST) })}
          onFocus={() => setOn(true)}
          onBlur={() => {
            setOn(false);
            keep();
          }}
          multiline
          submitBehavior="blurAndSubmit"
          // A browser has these two for it: without the second, Enter would write a line's end.
          blurOnSubmit
          onSubmitEditing={() => undefined}
          enterKeyHint="done"
          placeholder={w.of(p.ask, sprint)}
          placeholderTextColor={c.mute}
          selectionColor={c.focus}
          aria-label={w.of(p.name, sprint)}
          {...domProps({ dir: side, rows: 1 })}
          style={[text, { minHeight: 44, paddingTop: 10, paddingBottom: 12, color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: side }, web({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' })]}
        />
      </View>
      <Brought of={correction} changed={theirs} />
      {stands.help('goal') ? (
        <View>
          <Words as="note" tone="mute">
            {stands.help('goal')}
          </Words>
          {stands.under('goal', true)}
        </View>
      ) : null}
      {save.error || theirs || (correction.back && !correction.back.cleared) ? (
        <View style={{ alignItems: 'flex-start' }}>
          {save.error ? <NotSaved error={save.error} why={stands.why ?? save.why} /> : null}
          <Act small said={`${w.records.save}: ${w.of(p.name, sprint)}`} onPress={() => keep(true)}>
            {w.records.save}
          </Act>
        </View>
      ) : null}
    </View>
  );
}
