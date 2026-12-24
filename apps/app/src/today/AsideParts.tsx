import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { Tick } from '../drawings';
import { Act, Acts, Done, Facts, Go, NotSaved, Second, useLook, Words } from '../kit';
import { asideOf, type AsideMatter, type AsideOpens } from './aside';
import { useDayPage } from './day';

const useOpens = () => {
  const { go, open } = useDayPage();
  return (opens: AsideOpens) => ('form' in opens ? { onPress: () => open(opens.form === 'value' ? { value: opens.benefitId } : opens.form) } : go(opens));
};

/** A matter that needs no more than its record, its day and the way to it. As the page's large thing, a tick for every day it is over. */
export function AsideBody({ matter, lead = false, above = 0 }: { matter: AsideMatter; lead?: boolean; /** The space over it, where there is anything to say. */ above?: number }) {
  const { locale, m } = useLook();
  const { say, today } = useDayPage();
  const { record, words, note } = asideOf(matter, { locale, m, say, today });
  const late = lead && matter.state === 'late' && matter.on !== null ? calendarDaysBetween(matter.on, today) : 0;
  if (!record && !words && !note.length && !late) return null;
  return (
    <View style={{ marginTop: above }}>
      {record ? (
        <Words as="name" record="longer">
          {record}
        </Words>
      ) : null}
      {words ? <Words>{words}</Words> : null}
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
        <View style={{ marginTop: 16 }}>
          <Tick days={late} tone="late" />
        </View>
      ) : null}
    </View>
  );
}

/** What it does, and "Not this week". `lead` where it is the page's one action. */
export function AsideActs({ matter, lead = false }: { matter: AsideMatter; lead?: boolean }) {
  const { locale, m, layout } = useLook();
  const { acts, visit, say, today } = useDayPage();
  const opens = useOpens();
  const aside = asideOf(matter, { locale, m, say, today });
  const { did, busy, error } = visit.of(matter.key);
  const reminded = visit.of(`${matter.key}:reminded`);
  const phone = layout === 'phone';
  if (did) return <Done {...did} landing={matter.key} />;
  const Main = lead ? Go : Second;
  const [first, ...more] = aside.acts;
  const main = first ? (
    <Main {...opens(first.opens)} wide={phone}>
      {first.words}
    </Main>
  ) : null;
  const rest = (
    <>
      {more.map((act) => (
        <Act key={act.words} {...opens(act.opens)} small={phone}>
          {act.words}
        </Act>
      ))}
      {aside.remind && !reminded.did ? (
        <Act
          small={phone}
          waiting={reminded.busy}
          landing={`${matter.key}:reminded`}
          onPress={() => void visit.act(`${matter.key}:reminded`, async () => ({ words: say.matter.reminded, still: true, undo: await acts.remind(aside.remind!) }))}
        >
          {say.matter.remind}
        </Act>
      ) : null}
      {matter.parts.length ? (
        <Act small={phone} waiting={busy} landing={matter.key} onPress={() => void visit.act(matter.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(matter.parts) }))}>
          {say.notNow.act}
        </Act>
      ) : null}
    </>
  );
  const word = (
    <>
      {reminded.did ? <Done {...reminded.did} landing={`${matter.key}:reminded`} /> : null}
      {error || reminded.error ? <NotSaved error={error ?? reminded.error} /> : null}
    </>
  );
  // On a phone the button stays where the thumb is, so what comes of a press is said over it.
  return phone ? (
    <>
      {word}
      {main}
      <Acts centred>{rest}</Acts>
    </>
  ) : (
    <>
      <Acts>
        {main}
        {rest}
      </Acts>
      {word}
    </>
  );
}
