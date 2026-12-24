import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate, partsWords, stagesPageWords } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Stone } from '../drawings';
import { Act, Acts, Answers, Field, Go, NotSaved, Second, Unfolds, useLook, Words } from '../kit';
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
  /** Why it stands there, or who marked it and when. */
  why: string;
  /** What that person said. */
  note: string | null;
  /** Where it is settled. */
  way: Settles | null;
  /** What else belongs to it: a closure pack for each party. */
  more?: ReactNode;
  /** What the reader can say of it: that it is ready, where only a person can tell, or that it isn't needed. */
  marks: readonly MarkAs[];
  onMark: (as: MarkAs, note: string) => Promise<void>;
  /** The way back from a mark: today's own is undone, an older one opened again. */
  back: { is: 'undo' | 'reopen'; take: () => Promise<void> } | null;
  /** The key the keyboard lands on when what was pressed has gone. */
  landing: string;
  opens?: MarkAs | 'ask' | undefined;
}

/** One check: how it stands, what it is, why, and at the end what would settle it or what can be said of it. */
export function CheckRow({ name, stands, why, note, way, more, marks: offered, onMark, back, landing, opens }: CheckRowProps) {
  const { locale, m, layout, scale } = useLook();
  const w = stagesPageWords(locale);
  const id = useId();
  const [asking, setAsking] = useState(!!opens);
  const [taking, making] = [useSaving(), useSaving()];
  const beside = layout !== 'phone' && scale < 1.6;
  const both = offered.length > 1;
  const open = () => setAsking(!asking);
  const leads = way ? { said: interpolate(w.waySaid, { way: way.words, check: name }), waiting: making.busy, ...('href' in way ? { href: way.href } : { onPress: () => making.save(way.makes) }) } : null;
  const ends = [
    way && leads ? (
      <Act key="way" small {...leads}>
        {way.words}
      </Act>
    ) : null,
    offered.length ? (
      <Act key="mark" small onPress={open} opens={{ id, open: asking }} landing={landing} said={interpolate(both ? w.markSaid : w.outSaid, { check: name })}>
        {both ? w.mark : w.out}
      </Act>
    ) : null,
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
        <View style={beside ? { flexDirection: 'row', alignItems: 'center', gap: 24 } : { gap: 8 }}>
          <View style={beside ? { flex: 1, minWidth: 0 } : null}>
            <Words weight={stands === 'open' ? '600' : '500'} tight balance>
              {name}
            </Words>
            <Words as="note" tone="mute" balance>
              {why}
            </Words>
            {note ? (
              <Words as="note" tone="mute" record="whole">
                {note}
              </Words>
            ) : null}
          </View>
          {ends.length ? (
            <View style={beside ? { flexShrink: 0, maxWidth: '62%' } : null}>
              <Acts>{ends}</Acts>
            </View>
          ) : null}
        </View>
        {more}
        {making.error && way && 'why' in way ? <NotSaved error={making.error} why={way.why(making.error)} /> : null}
        {taking.error ? <NotSaved error={taking.error} why={whyNotDone(m, taking.error)} /> : null}
        <Unfolds open={asking && offered.length > 0} id={id} style={{ marginTop: 10, marginBottom: 6, maxWidth: 520 }}>
          <Asked
            name={name}
            about={landing}
            offered={offered}
            onMark={async (as, words) => {
              await onMark(as, words);
              // Taken back, the check stands as it did before anybody was asked.
              setAsking(false);
            }}
            opens={opens === 'ask' ? undefined : opens}
          />
        </Unfolds>
      </View>
    </View>
  );
}

/** What the reader says of a check, and a few words with it, since everyone who reads the check reads them. `main` where keeping it is the page's one action. */
export function Asked({ name, about, offered, onMark, opens, main = false }: { main?: boolean; name: string; /** Which check it is. */ about: string; offered: readonly MarkAs[]; onMark: CheckRowProps['onMark']; opens: MarkAs | undefined }) {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const form = useForm<{ as: MarkAs | null; words: string }>('stageCheck', about, { as: null, words: '' }, { holds: (it) => it.words.trim() !== '', brings: (was) => (opens ? { ...was, as: opens } : was) });
  const { words } = form.written;
  const said = form.written.as;
  // What isn't offered any more was said of a check that stood otherwise.
  const as = said && offered.includes(said) ? said : (opens ?? (offered.length > 1 ? null : offered[0]!));
  const [tried, setTried] = useState(0);
  const { busy, error, save } = useSaving();
  const Keep = main ? Go : Second;
  const keep = () => {
    if (!words.trim()) return setTried(tried + 1);
    save(() => onMark(as!, words.trim()).then(form.letGo));
  };
  return (
    <View style={{ gap: 14 }}>
      {offered.length > 1 ? (
        <Answers<MarkAs>
          label={name}
          answers={[
            { id: 'ready', words: w.ready },
            { id: 'not_applicable', words: w.out },
          ]}
          chosen={as}
          onAnswer={(next) => form.set({ as: next })}
        />
      ) : null}
      <Brought of={form} />
      {as ? (
        <>
          <Field key={`${as}${tried}`} label={as === 'ready' ? w.shows : w.why} kind="lines" value={words} onChange={(typed) => form.set({ words: typed.slice(0, NOTE) })} focused error={tried && !words.trim() ? w.missing : null} />
          <Keep onPress={keep} waiting={busy}>
            {as === 'ready' ? w.keepReady : w.keepOut}
          </Keep>
          {error ? <NotSaved error={error} why={whyNotDone(m, error)} /> : null}
        </>
      ) : null}
    </View>
  );
}
