import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate, partsWords, stagesPageWords } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Stone } from '../drawings';
import { Act, Acts, Field, Go, NotSaved, Second, Unfolds, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import type { Standing } from './compose';
import { whyNotDone } from './why';

/** The most the server keeps of what somebody says of a check. */
const NOTE = 600;

export type MarkAs = 'ready' | 'not_applicable';

/** Where a check is settled: another page, or a pack that is made and then opened. */
export type Settles = { words: string; href: string } | { words: string; makes: () => Promise<void>; why: (error: unknown) => string | undefined };

export interface CheckRowProps {
  /** What is checked, in the app's own words. */
  name: string;
  stands: Standing;
  /** Why it stands there, or who marked it and when. None where what belongs to it says so itself. */
  why: string | null;
  /** What that person said. */
  note: string | null;
  /** Where it is settled. */
  way: Settles | null;
  /** What else belongs to it: a closure pack for each party. */
  more?: ReactNode;
  /** Where what came before that stands. */
  also: { words: string; href: string } | null;
  /** What the reader can say of it, a button each: that it is ready, where only a person can tell, or that it isn't needed. */
  marks: readonly MarkAs[];
  onMark: (as: MarkAs, note: string) => Promise<void>;
  /** The way back from a mark: today's own is undone, an older one opened again. */
  back: { is: 'undo' | 'reopen'; take: () => Promise<void> } | null;
  /** The key the keyboard lands on when what was pressed has gone. */
  landing: string;
  opens?: MarkAs | undefined;
}

/** What the reader can say of a check: each answer's button, which opens the question that goes with it. */
export function useAsking(name: string, offered: readonly MarkAs[], landing: string, opens: MarkAs | undefined) {
  const w = stagesPageWords(useLook().locale);
  const id = useId();
  const [asking, setAsking] = useState<MarkAs | null>(opens ?? null);
  const open = asking && offered.includes(asking) ? asking : null;
  const answers = offered.map((as, i) => ({
    as,
    words: as === 'ready' ? w.mark : w.out,
    // The keyboard comes back to the first of them.
    press: { onPress: () => setAsking(open === as ? null : as), opens: { id, open: open === as }, landing: i ? undefined : landing, said: interpolate(as === 'ready' ? w.markSaid : w.outSaid, { check: name }) },
  }));
  return { id, open, answers, close: () => setAsking(null) };
}

/** One check: how it stands, what it is, why, and at the end what would settle it or what can be said of it. */
export function CheckRow({ name, stands, why, note, way, more, also, marks: offered, onMark, back, landing, opens }: CheckRowProps) {
  const { locale, m, layout, scale } = useLook();
  const w = stagesPageWords(locale);
  const { id, open, answers, close } = useAsking(name, offered, landing, opens);
  const [taking, making] = [useSaving(), useSaving()];
  const beside = layout !== 'phone' && scale < 1.6;
  const leads = way ? { said: interpolate(w.waySaid, { way: way.words, check: name }), waiting: making.busy, ...('href' in way ? { href: way.href } : { onPress: () => making.save(way.makes) }) } : null;
  const ends = [
    way && leads ? (
      <Act key="way" small {...leads}>
        {way.words}
      </Act>
    ) : null,
    also ? (
      <Act key="also" small href={also.href}>
        {also.words}
      </Act>
    ) : null,
    ...answers.map(({ as, words, press }) => (
      <Act key={as} small {...press}>
        {words}
      </Act>
    )),
    back ? (
      <Act key="back" small onPress={() => taking.save(back.take)} waiting={taking.busy} landing={landing} said={interpolate(back.is === 'undo' ? w.undoSaid : w.reopenSaid, { check: name })}>
        {back.is === 'undo' ? partsWords(locale).undo : w.reopen}
      </Act>
    ) : null,
  ].filter(Boolean);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 16, minHeight: layout === 'phone' ? 52 : 50, paddingVertical: beside ? 10 : 14 }}>
      <View style={{ minWidth: marks.stone.flat[0] * scale, alignItems: 'center' }}>
        <Stone state={stands === 'out' ? 'none' : stands === 'ready' ? 'done' : 'open'} said={w.stands[stands]} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={beside ? { flexDirection: 'row', alignItems: more && !way ? 'flex-start' : 'center', gap: 24 } : { gap: 8 }}>
          <View style={beside ? { flex: 1, minWidth: 0 } : null}>
            <Words weight={stands === 'open' ? '600' : '500'} tight balance>
              {name}
            </Words>
            {why ? (
              <Words as="note" tone="mute" balance>
                {why}
              </Words>
            ) : null}
            {note ? (
              <Words as="note" tone="mute" record="whole">
                {note}
              </Words>
            ) : null}
            {more}
          </View>
          {ends.length ? (
            <View style={beside ? { flexShrink: 0, maxWidth: '62%' } : null}>
              <Acts>{ends}</Acts>
            </View>
          ) : null}
        </View>
        {making.error && way && 'why' in way ? <NotSaved error={making.error} why={way.why(making.error)} /> : null}
        {taking.error ? <NotSaved error={taking.error} why={whyNotDone(m, taking.error)} /> : null}
        <Unfolds open={!!open} id={id} style={{ marginTop: 10, marginBottom: 6, maxWidth: 520 }}>
          {open ? <Asked key={open} as={open} about={landing} onMark={onMark} onKept={close} /> : null}
        </Unfolds>
      </View>
    </View>
  );
}

/** The few words that go with what the reader says of a check, since everyone who reads the check reads them. `main` where keeping them is the page's one action. */
export function Asked({ as, about, onMark, onKept, main = false }: { as: MarkAs; /** Which check it is. */ about: string; onMark: CheckRowProps['onMark']; /** Taken back, the check stands as it did before anybody was asked. */ onKept: () => void; main?: boolean }) {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const form = useForm('stageCheck', `${about}:${as}`, { words: '' }, { holds: (it) => it.words.trim() !== '' });
  const { words } = form.written;
  const [tried, setTried] = useState(0);
  const { busy, error, save } = useSaving();
  const Keep = main ? Go : Second;
  const keep = () => {
    if (!words.trim()) return setTried(tried + 1);
    save(async () => {
      await onMark(as, words.trim());
      form.letGo();
      onKept();
    });
  };
  return (
    <View style={{ gap: 14 }}>
      <Brought of={form} />
      <Field key={tried} label={as === 'ready' ? w.shows : w.why} kind="lines" value={words} onChange={(typed) => form.set({ words: typed.slice(0, NOTE) })} focused error={tried && !words.trim() ? w.missing : null} />
      <Keep onPress={keep} waiting={busy}>
        {w.keep}
      </Keep>
      {error ? <NotSaved error={error} why={whyNotDone(m, error)} /> : null}
    </View>
  );
}
