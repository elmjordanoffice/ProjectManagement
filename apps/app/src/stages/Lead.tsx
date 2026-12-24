import { useId, useState } from 'react';
import { View } from 'react-native';
import type { ReadinessItem } from '@almodeer/domain';
import { interpolate, readinessTodo, stagesPageWords } from '@almodeer/i18n';
import { Go, LeadFoot, LeadLine, NotSaved, Second, Tile, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { Asked } from './CheckRow';
import { Moved, type Onward } from './Onward';
import { useRows, type ChecksOf } from './useRows';

/** The first thing still open in the stage: what there is to do, why it is open, the way to settle it, and that it isn't needed here. */
export function LeadCheck({ item, size, ...of }: ChecksOf & { item: ReadinessItem; size: 'lead' | 'full' }) {
  const { locale } = useLook();
  const w = stagesPageWords(locale);
  const id = useId();
  const { name, why, note, way, more, marks, onMark, landing, opens } = useRows(of)(item);
  const [asking, setAsking] = useState(!!opens);
  const making = useSaving();
  const both = marks.length > 1;
  const mark = marks.length ? { onPress: () => setAsking(!asking), opens: { id, open: asking }, landing, said: interpolate(both ? w.markSaid : w.outSaid, { check: name }) } : null;
  const says = both ? w.mark : w.out;
  return (
    <Tile tone="lead" size={size}>
      <LeadLine words={readinessTodo(locale, item.key)} />
      <Words tone="mute" style={{ marginTop: 10 }}>
        {why}
      </Words>
      {note ? (
        <Words as="note" tone="mute" record="whole" style={{ marginTop: 6 }}>
          {note}
        </Words>
      ) : null}
      {more}
      <LeadFoot>
        {way ? (
          <Go arrow said={interpolate(w.waySaid, { way: way.words, check: name })} waiting={making.busy} {...('href' in way ? { href: way.href } : { onPress: () => making.save(way.makes) })}>
            {way.words}
          </Go>
        ) : mark && !asking ? (
          <Go {...mark}>{says}</Go>
        ) : null}
        {mark && (way || asking) ? <Second {...mark}>{says}</Second> : null}
      </LeadFoot>
      {making.error && way && 'why' in way ? <NotSaved error={making.error} why={way.why(making.error)} /> : null}
      {asking && marks.length ? (
        <View id={id} style={{ marginTop: 16, maxWidth: 520 }}>
          <Asked main={!way} name={name} offered={marks} onMark={onMark} opens={opens === 'ask' ? undefined : opens} />
        </View>
      ) : null}
    </Tile>
  );
}

/** Nothing is open in the stage, so going on is what the page asks: to the next stage, or at the end to the archive. */
export function LeadOn({ onward }: { onward: Onward }) {
  const { title, aim, words, ...to } = onward.main!;
  return (
    <Tile tone="lead" size="full">
      <LeadLine words={title} />
      {aim ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {aim}
        </Words>
      ) : null}
      <LeadFoot>
        <Go arrow {...to}>
          {words}
        </Go>
      </LeadFoot>
      <Moved of={onward} />
    </Tile>
  );
}
