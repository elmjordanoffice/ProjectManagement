import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { Tick } from '../drawings';
import { Done, Facts, Go, LeadFoot, LeadLine, NotSaved, Second, Sides, Third, Tile, TileActs, useLook, Words, type SecondProps } from '../kit';
import { asideOf, type AsideMatter, type AsideOpens } from './aside';
import { useDayPage, useSays } from './day';
import { spoken } from './says';

const useOpens = () => {
  const { go, open } = useDayPage();
  return (opens: AsideOpens) => ('form' in opens ? { onPress: () => open(opens.form === 'value' ? { value: opens.benefitId } : opens.form) } : go(opens));
};

/** What a matter with no drawing of its own rests on: its record and its day. On the dark tile, a tick for every day it is over. */
function AsideBody({ matter, lead }: { matter: AsideMatter; lead: boolean }) {
  const { locale, m } = useLook();
  const { say, today } = useDayPage();
  const { record, words, note } = asideOf(matter, { locale, m, say, today });
  const late = lead && matter.state === 'late' && matter.on !== null ? calendarDaysBetween(matter.on, today) : 0;
  if (!record && !words && !note.length && !late) return null;
  return (
    <View style={{ marginTop: lead ? 14 : 6, gap: 2 }}>
      {record ? (
        <Words weight="600" record="longer">
          {record}
        </Words>
      ) : null}
      {words ? <Words tone={lead ? 'ink' : 'mute'}>{words}</Words> : null}
      {note.length ? (
        <Facts
          of={note.map((n) => (
            <Words key={n.words} as="note" tone={n.late ? 'lateInk' : 'mute'} weight={n.late ? '600' : undefined}>
              {n.words}
            </Words>
          ))}
        />
      ) : null}
      {late ? (
        <View style={{ marginTop: 14 }}>
          <Tick days={late} tone="late" />
        </View>
      ) : null}
    </View>
  );
}

/** What it does, and "Not this week". On the dark tile the first is the page's one action. */
function AsideActs({ matter, lead }: { matter: AsideMatter; lead: boolean }) {
  const { locale, m, layout } = useLook();
  const { acts, visit, say, today } = useDayPage();
  const opens = useOpens();
  const aside = asideOf(matter, { locale, m, say, today });
  const { did, busy, error } = visit.of(matter.key);
  const reminding = `${matter.key}:reminded`;
  const reminded = visit.of(reminding);
  const wide = lead && layout === 'phone';
  const Foot = lead ? LeadFoot : TileActs;
  if (did) {
    return (
      <Foot>
        <Done {...did} landing={matter.key} />
      </Foot>
    );
  }
  const met = aside.mark && acts.markMet(aside.mark);
  const ways = aside.acts.map(({ words, opens: to }): SecondProps => ({ ...opens(to), children: words }));
  // What is done here comes before what only opens.
  const [first, ...more]: SecondProps[] = met ? [{ onPress: () => void visit.act(matter.key, async () => ({ words: say.matter.marked, undo: await met() })), waiting: busy, landing: matter.key, children: say.matter.markMet }, ...ways] : ways;
  return (
    <>
      {reminded.did ? (
        <View style={{ marginTop: 10 }}>
          <Done {...reminded.did} landing={reminding} />
        </View>
      ) : null}
      {error || reminded.error ? <NotSaved error={error ?? reminded.error} /> : null}
      <Foot>
        {first ? lead ? <Go arrow wide={wide} {...first} /> : <Second {...first} /> : null}
        {more.map((act) => (
          <Third key={act.children} {...act} />
        ))}
        {aside.remind && !reminded.did ? (
          <Third landing={reminding} onPress={() => void visit.act(reminding, async () => ({ words: say.matter.reminded, still: true, undo: await acts.remind(aside.remind!) }))}>
            {say.matter.remind}
          </Third>
        ) : null}
        {matter.parts.length ? (
          <Third landing={matter.key} onPress={() => (busy ? undefined : void visit.act(matter.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(matter.parts) })))}>
            {say.notNow.act}
          </Third>
        ) : null}
      </Foot>
    </>
  );
}

/** A matter that needs no more than its record, its day and the way to it: a tile of its own, or the page's dark one. */
export function AsideTile({ matter, lead = false, size }: { matter: AsideMatter; lead?: boolean; size?: TileSize }) {
  const says = spoken(useSays()(matter));
  return (
    <Tile tone={lead ? 'lead' : 'plain'} size={size ?? (lead ? 'lead' : 'half')} name={lead ? undefined : says}>
      {lead ? (
        <>
          <LeadLine words={says} />
          <AsideBody matter={matter} lead />
          <AsideActs matter={matter} lead />
        </>
      ) : (
        <Sides acts={<AsideActs matter={matter} lead={false} />}>
          <AsideBody matter={matter} lead={false} />
        </Sides>
      )}
    </Tile>
  );
}
