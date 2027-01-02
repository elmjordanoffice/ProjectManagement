import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type HeadlineAt, type LessonPageWords, type Locale, type Messages } from '@almodeer/i18n';
import { Framed } from '../decisions/LogPage';
import { useDecisionWords } from '../decisions/parts';
import { Act, Acts, Band, DatedRow, Facts, Go, Heading, LargeThing, Lines, Loading, Nothing, NotLoaded, Rows, Tool, useLook, useTell, Words } from '../kit';
import { costLines, own } from '../knowledge/words';
import { ExportOf } from '../registers/log/ExportOf';
import type { Entry } from '../registers/data';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { PlusIcon } from '../ui/icons';
import { ConfirmLesson, LessonAside, LessonForm, OpenLesson } from './LessonPanel';
import { costOf, lessonsHeadline, written } from './read';
import { useLessonActs, useLessons, useLessonWords, type LessonsRead } from './useLessons';

type Views = Parameters<typeof Framed>[0]['views'];

/** Run → Decisions → Lessons: what this project learned, newest first, with the drafts that wait for a manager over them. */
export function Lessons({ views }: { views: Views }) {
  const { read, error, retry } = useLessons();
  if (read) return <Loaded read={read} views={views} />;
  return (
    <Framed waiting view="lessons" views={views}>
      {error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }]} />}
    </Framed>
  );
}

function Loaded({ read, views }: { read: LessonsRead; views: Views }) {
  const { locale, m, layout } = useLook();
  const phone = layout === 'phone';
  const router = useRouter();
  const tell = useTell();
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  const { today, lessons, drafts, edits } = read;
  const w = useLessonWords(today);
  const log = useDecisionWords('');
  const acts = useLessonActs();
  const [panel, setPanel] = useState<'add' | 'export' | null>(null);
  const [pressed, setAsked] = useState<{ of: Entry; what: 'confirm' | 'correct' | 'aside' } | null>(null);
  // As it stands now: somebody else may change it while its panel is open.
  const asked = pressed && { ...pressed, of: [...read.drafts, ...read.lessons].find((e) => e.id === pressed.of.id) ?? pressed.of };
  const at: HeadlineAt = { locale, today };
  const waiting = edits ? drafts : [];
  const archived = !!useSession().project?.archivedOn;
  const says = lessonsHeadline(at, { waiting: waiting.length, kept: lessons.length }, archived);
  const open = (id: string | undefined) => router.setParams({ entry: id });
  const shut = useShut(panel, setPanel);
  const shutAsked = useShut(pressed, setAsked);
  const leave = useShut(entry ?? null, () => open(undefined));
  const add = () => setPanel('add');
  const some = lessons.length + waiting.length > 0;
  return (
    <>
      <Framed
        view="lessons"
        views={views}
        end={edits && some ? phone ? <Tool icon={PlusIcon} label={w.add} onPress={add} /> : <Go onPress={add}>{w.add}</Go> : null}
        // None is written down any more in an archived project, so what it says of having none is all there is.
        bands={archived && !some ? null : (
          <Band>
            {some ? null : <Nothing words={edits ? w.empty : w.emptyReader} {...(edits ? { start: { words: w.add, onPress: add } } : null)} />}
            <View style={{ gap: 40 }}>
              {waiting.length ? (
                <View>
                  <Heading>{w.toConfirm}</Heading>
                  <Rows label={w.toConfirm}>
                    {waiting.map((e) => (
                      <DatedRow
                        key={e.id}
                        when={{ on: e.raisedOn }}
                        today={today}
                        name={own(locale, e.title)}
                        whole
                        note={noteOf(e, w, m, locale, phone)}
                        open={{ onPress: () => open(e.id) }}
                        acts={
                          <>
                            <Act small said={`${w.confirm}: ${e.title}`} onPress={() => setAsked({ of: e, what: 'confirm' })}>
                              {w.confirm}
                            </Act>
                            <Act small said={`${w.notThis}: ${e.title}`} onPress={() => setAsked({ of: e, what: 'aside' })}>
                              {w.notThis}
                            </Act>
                          </>
                        }
                      />
                    ))}
                  </Rows>
                </View>
              ) : null}
              {lessons.length ? (
                <View>
                  <Heading>{w.written}</Heading>
                  <Rows label={w.written}>
                    {lessons.map((e) => (
                      <DatedRow key={e.id} when={{ on: e.raisedOn }} today={today} name={own(locale, e.title)} whole note={noteOf(e, w, m, locale, phone)} end={phone ? undefined : costOfLesson(e, locale)} open={{ onPress: () => open(e.id) }} caret />
                    ))}
                  </Rows>
                  <View style={{ marginTop: 28 }}>
                    <Acts>
                      <Act href="/run/lessons/table">{w.openAll}</Act>
                      <Act onPress={() => setPanel('export')}>{log.export}</Act>
                    </Acts>
                  </View>
                </View>
              ) : null}
            </View>
          </Band>
        )}
      >
        <LargeThing says={says} level={1} />
      </Framed>
      <OpenLesson id={entry ?? null} read={read} w={w} acts={acts} onClose={() => open(undefined)} onAsk={(of, what) => setAsked({ of, what })} />
      {panel === 'add' ? <LessonForm w={w} acts={acts} onClose={shut} onDone={() => tell(w.added)} /> : null}
      {asked?.what === 'correct' ? <LessonForm key={asked.of.id} of={asked.of} w={w} acts={acts} onClose={shutAsked} onDone={() => tell(w.saved)} /> : null}
      {asked?.what === 'confirm' ? <ConfirmLesson key={asked.of.id} of={asked.of} w={w} acts={acts} onClose={shutAsked} /> : null}
      {asked?.what === 'aside' ? <LessonAside key={asked.of.id} of={asked.of} w={w} acts={acts} onClose={shutAsked} onDone={() => (tell(w.aside.done), entry === asked.of.id && leave())} /> : null}
      <ExportOf open={panel === 'export'} register="lessons" name={m.registerPages.names.lessons} onClose={shut} />
    </>
  );
}

const costOfLesson = (e: Entry, locale: Locale) => costLines(locale, costOf(e))?.amount;

/** What to do next time and who may learn from it. What it cost stands at the row's end, and on a phone here. */
function noteOf(e: Entry, w: LessonPageWords, m: Messages, locale: Locale, phone: boolean): ReactNode {
  const next = written(e, 'nextTime') || written(e, 'learned');
  const facts =
    e.state === 'draft'
      ? [e.origin === 'deputy' ? w.from.deputy : w.from.other]
      : [phone ? costOfLesson(e, locale) : null, e.status === 'applied' ? m.registerPages.statuses.lesson.applied : null, m.knowledge.scope[e.scope === 'organisation' ? 'shared' : 'kept']];
  return (
    <Lines
      of={[
        next ? (
          <Words key="next" record="longer">
            {next}
          </Words>
        ) : null,
        <Facts key="facts" of={facts.filter(Boolean)} />,
      ]}
    />
  );
}
