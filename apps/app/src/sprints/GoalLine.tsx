/** What the sprint is for: written where it stands, on a line of its own, and kept as the hand leaves it. Those who don't plan read it. */
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { textDirection, type SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { domProps, web } from '../ui/web';
import type { PlanningPage } from './data';
import { useSave } from './useWork';

const MOST = 300;

export function GoalLine({ sprint, may, projectId, w }: { sprint: NonNullable<PlanningPage['sprint']>; may: boolean; projectId: string; w: SprintPageWords }) {
  const { c, dir, rtl, focusRing, letters } = useLook();
  const client = useTRPCClient();
  const save = useSave();
  const [typed, setTyped] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const p = w.planning.goal;
  const kept = sprint.goal ?? '';
  if (!may)
    return (
      <View style={{ paddingTop: 10, paddingBottom: 12, borderBottomWidth: 1, borderColor: c.hair }}>
        <Words record={kept ? 'whole' : undefined} weight={kept ? '500' : undefined} tone={kept ? 'ink' : 'mute'} balance={false}>
          {kept || p.none}
        </Words>
      </View>
    );
  const value = typed ?? kept;
  const side = value ? textDirection(value, dir) : dir;
  const text = letters('body', { weight: value ? '500' : '400' });
  const leave = () => {
    setOn(false);
    const goal = value.trim();
    if (typed === null || goal === kept) return setTyped(null);
    save.run(() => client.sprints.setGoal.mutate({ projectId, sprintId: sprint.id, version: sprint.version, goal: goal || null }), p.saved, () => setTyped(null));
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ paddingBottom: on ? 0 : focusRing - 1.5, borderBottomWidth: on ? focusRing : 1.5, borderColor: on ? c.focus : c.control }}>
        <TextInput
          value={value}
          onChangeText={(words) => setTyped(words.replace(/\n/g, ' ').slice(0, MOST))}
          onFocus={() => setOn(true)}
          onBlur={leave}
          multiline
          submitBehavior="blurAndSubmit"
          enterKeyHint="done"
          placeholder={w.of(p.ask, sprint)}
          placeholderTextColor={c.mute}
          selectionColor={c.focus}
          aria-label={w.of(p.name, sprint)}
          {...domProps({ dir: side, rows: 1 })}
          style={[text, { minHeight: 44, paddingTop: 10, paddingBottom: 12, color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: side }, web({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' })]}
        />
      </View>
      {save.error ? <NotSaved error={save.error} why={save.why} /> : null}
    </View>
  );
}
