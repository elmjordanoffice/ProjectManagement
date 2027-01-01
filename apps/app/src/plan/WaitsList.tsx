import { useState } from 'react';
import { View } from 'react-native';
import { unlinkedAllWords, unlinkedLine, unlinkedOfThem } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Act, Panel, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import type { PlanSnapshot } from './data';
import { useWaits, type Waits } from './waits';
import { WaitsAct } from './WaitsAct';

/** The milestones of the contract that no work leads to, a row each: its name, the contract's date, and what can be done about it there. */
export function WaitsRows({ waits, label, onLeave }: { waits: readonly Waits[]; label: string; /** Before the way to choose opens over what the rows stand in. */ onLeave?: () => void }) {
  return (
    <Rows label={label}>
      {waits.map((one) => {
        const { way } = one;
        return <Row key={one.taskId} name={one.name} note={one.dates} acts={<WaitsAct waits={onLeave && way && 'onPress' in way ? { ...one, way: { ...way, onPress: () => { onLeave(); way.onPress(); } } } : one} />} />;
      })}
    </Rows>
  );
}

/** All of them in a panel, which closes once work comes before the last. */
export function WaitsPanel({ plan, projectId, onClose }: { plan: PlanSnapshot | undefined; projectId?: string; onClose: () => void }) {
  const { locale } = useLook();
  const waits = useWaits(plan, projectId);
  const names = waits.map(({ name }) => name);
  // Its words stay while it leaves.
  const [title, setTitle] = useState('');
  const says = names.length ? unlinkedLine(locale, names) : title;
  if (says !== title) setTitle(says);
  return (
    <Panel open={!plan || waits.length > 0} onClose={onClose} title={says}>
      <View style={{ gap: 14 }}>
        <Words>{unlinkedAllWords(locale).until}</Words>
        <WaitsRows waits={waits} label={says} onLeave={onClose} />
      </View>
    </Panel>
  );
}

/** One line for all of them, with the way on. Nothing while there is none, or go-live is the only one and is `said` beside it. */
export function WaitsLine({ plan, said = false }: { plan: PlanSnapshot; said?: boolean }) {
  const { locale } = useLook();
  const [open, setOpen] = useState(false);
  const waits = useWaits(plan);
  const them = waits.map(({ taskId, name }) => ({ name, goLive: taskId === plan.keyDate?.taskId }));
  if (!them.length || (said && them.length === 1 && them[0]!.goLive)) return null;
  return (
    <View testID="milestones-without-work" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
      <Words as="note">{unlinkedOfThem(locale, them).title}</Words>
      {waits.length === 1 ? <WaitsAct waits={waits[0]!} /> : plan.canEdit ? (
        <Act small onPress={() => setOpen(true)}>
          {unlinkedAllWords(locale).act}
        </Act>
      ) : null}
      {open ? <WaitsPanel plan={plan} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}
