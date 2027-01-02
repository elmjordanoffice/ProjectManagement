import { useState } from 'react';
import { View } from 'react-native';
import type { Matter, ProjectRole } from '@almodeer/domain';
import { benefitDueLine, isolateName, partyDayWords, type Locale } from '@almodeer/i18n';
import { Act, DatedRow, Facts, FootLinks, Lines, NotLoaded, Panel, Row, Rows, Tile, useLook, Words, type Way } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { InProject } from '../../state/session';
import { SinceLines } from '../Panels';
import { dueDay } from '../due';
import { useToCheckWay } from '../toCheck';
import { useSince } from '../useSince';
import { comesNext, silences, silenceSaid, waitedOn, type RowAt } from './across';
import { useLessons } from './Lessons';
import type { OverList } from './List';
import type { AllDay } from './useAllDay';
import { useOpens, type OpensOf } from './useOpens';

interface RestOf {
  of: AllDay;
  today: string;
  at: RowAt;
  /** What stands in the list over it, which isn't said twice. */
  matters: readonly Matter[];
  open: (over: OverList) => void;
}
interface Listed<T> extends Pick<RestOf, 'today' | 'at'> {
  of: readonly T[];
}

/** What is quieter than the list: what comes next from a client's or a vendor's side; then, in one line of links, what can wait until there is time, and at its end the page's ways out. */
export function Rest(rest: RestOf) {
  const { of, today, at, matters } = rest;
  const { quiet } = of;
  if (quiet.loading) return null;
  const next = comesNext(of.digests, matters, today);
  return (
    <>
      {quiet.error ? (
        <Tile size="full">
          <NotLoaded error={quiet.error} onRetry={quiet.again} />
        </Tile>
      ) : null}
      {next.length ? <Next of={next} today={today} at={at} /> : null}
      <Foot {...rest} />
    </>
  );
}

/**
 * What can wait until there is time: whom the reader keeps waiting, who hasn't been heard from, a value due on an archived
 * project, and the lessons that fit. One of a kind is named and opens itself; of several, their number opens them all.
 */
function useSpare({ of, today, at, matters, open }: RestOf) {
  const { all, locale, m } = at;
  const opens = useOpens();
  const [over, setOver] = useState<'waits' | 'unheard' | 'archived' | null>(null);
  const shut = () => setOver(null);
  const lessons = useLessons(of.digests, at);
  const waits = waitedOn(of.digests, matters);
  const unheard = silences(of.digests);
  const values = of.archived.flatMap(({ project, due }) => due.map((value) => ({ project, value })));
  const [wait] = waits;
  const [silent] = unheard;
  const [value] = values;
  const toCheck = useToCheckWay();
  const ways: (Way | null)[] = [
    wait ? (waits.length > 1 ? { words: all.waitsForAll(waits.length), onPress: () => setOver('waits') } : { words: all.waitsFor(wait.of.name, wait.of.waiting), ...opens(wait.project.id).task(wait.of.taskId) }) : null,
    toCheck,
    silent ? { words: all.aboutOf(m.notHeard.title, unheard.length > 1 ? String(unheard.length) : isolateName(locale, silent.of.name)), ...(unheard.every(({ project }) => project.id === silent.project.id) ? opens(silent.project.id).href(PAGE_HREF.notHeard) : { onPress: () => setOver('unheard') }) } : null,
    value ? (values.length > 1 ? { words: all.aboutOf(all.archived, String(values.length)), onPress: () => setOver('archived') } : { words: valueSaid(locale, value.value), onPress: () => open({ projectId: value.project.id, form: { value: value.value.benefitId } }) }) : null,
    lessons.way,
  ];
  const panels = (
    <>
      <Panel open={over === 'waits'} onClose={shut} title={all.waits.title}>
        <Waits of={waits} today={today} at={at} />
      </Panel>
      <Panel open={over === 'unheard'} onClose={shut} title={m.notHeard.title}>
        <Unheard of={unheard} today={today} at={at} />
      </Panel>
      <Panel open={over === 'archived'} onClose={shut} title={all.archived}>
        <Rows>
          {values.map(({ project, value: one }) => (
            <DatedRow key={one.benefitId} when={{ on: one.since }} today={today} name={<Words weight="500">{valueSaid(locale, one)}</Words>} note={<Whose>{project.name}</Whose>} open={{ onPress: () => open({ projectId: project.id, form: { value: one.benefitId } }) }} caret />
          ))}
        </Rows>
      </Panel>
      {lessons.panels}
    </>
  );
  return { ways: ways.flatMap((way) => way ?? []), panels };
}

const valueSaid = (locale: Locale, { title, every, period }: AllDay['archived'][number]['due'][number]) => benefitDueLine(locale, title, every, period);

/** Whose work it is said of, last and quietest. */
const Whose = ({ children }: { children: string }) => (
  <Words as="note" tone="mute" record>
    {children}
  </Words>
);

/** What comes next from the reader's side on each project, and what it needs first, as the project's own page says it. */
function Next({ of, today, at: { all, locale } }: Listed<ReturnType<typeof comesNext>[number]>) {
  const opens = useOpens();
  const party = partyDayWords(locale, today);
  return (
    <Tile size="full" name={all.next}>
      <Rows>
        {of.map(({ project, of: c }) => (
          <DatedRow
            key={`${project.id} ${c.taskId}`}
            when={dueDay({ ...c, due: c.due! })}
            today={today}
            name={c.name}
            note={<Lines of={[c.needs > 0 ? party.waits(c.needs) : null, <Whose key="project">{project.name}</Whose>]} />}
            open={opens(project.id).today()}
            caret
          />
        ))}
      </Rows>
    </Tile>
  );
}

/** The reader's own work that others wait on. How many wait is said and never who: nobody's name goes with them from one project to another. */
function Waits({ of, today, at: { all, say } }: Listed<ReturnType<typeof waitedOn>[number]>) {
  const opens = useOpens();
  return (
    <Rows>
      {of.map(({ project, of: c }) => (
        <DatedRow
          key={`${project.id} ${c.taskId}`}
          when={dueDay({ ...c, due: c.due! })}
          today={today}
          name={c.name}
          note={
            <Lines
              of={[
                <Facts
                  key="facts"
                  of={[
                    c.overdue ? (
                      <Words key="late" as="note" weight="600" tone="lateInk">
                        {say.late(c.lateBy, c.milestone)}
                      </Words>
                    ) : null,
                    all.waiting(c.waiting),
                  ].filter(Boolean)}
                />,
                <Whose key="project">{project.name}</Whose>,
              ]}
            />
          }
          open={opens(project.id).task(c.taskId)}
          caret
        />
      ))}
    </Rows>
  );
}

function Unheard({ of, today, at: { all } }: Listed<ReturnType<typeof silences>[number]>) {
  const opens = useOpens();
  return (
    <Rows>
      {of.map(({ project, of: line, about }) => (
        <DatedRow
          key={`${project.id} ${line.key}`}
          when={{ on: line.neededOn }}
          today={today}
          name={line.name}
          note={<Lines of={[about.length ? <Facts key="about" of={about.map((name) => <Whose key={name}>{name}</Whose>)} /> : null, silenceSaid(line, all), <Whose key="project">{project.name}</Whose>]} />}
          open={opens(project.id).href(PAGE_HREF.notHeard)}
          caret
        />
      ))}
    </Rows>
  );
}

const MANAGES = ['manager', 'co_manager'];

/** At its end stand what only the reader may see, for a screen that is shared, and what changed. */
function Foot(rest: RestOf) {
  const { of, at } = rest;
  const { all, say } = at;
  const spare = useSpare(rest);
  const [over, setOver] = useState<'private' | 'news' | null>(null);
  const shut = () => setOver(null);
  const manages = of.projects.some((p) => p.myRole !== null && MANAGES.includes(p.myRole));
  const end: Way[] = [...(manages ? [{ words: say.tiles.private, onPress: () => setOver('private') }] : []), { words: all.changesOn(of.digests.filter((d) => d.since).length), onPress: () => setOver('news') }];
  return (
    <>
      <FootLinks name={say.parts.spare} ways={spare.ways} end={end} />
      {spare.panels}
      <Private of={of} open={over === 'private'} onClose={shut} at={at} />
      <News of={of} open={over === 'news'} onClose={shut} at={at} />
    </>
  );
}

interface PanelOf {
  of: AllDay;
  open: boolean;
  onClose: () => void;
  at: RowAt;
}

/** The reader's private reviews and the prompts about people, each under the project it is of. */
function Private({ of, open, onClose, at: { all, say } }: PanelOf) {
  const opens = useOpens();
  const reviews = of.digests.flatMap(({ project, reviews: ready }) => ready.map((review) => ({ project, review })));
  return (
    <Panel open={open} onClose={onClose} title={say.tiles.private}>
      <Words as="note" tone="mute" style={{ marginBottom: 8 }}>
        {reviews.length || of.people.length ? say.tiles.privateNote : all.nothingPrivate}
      </Words>
      <Rows>
        {reviews.map(({ project, review }) => (
          <Row
            key={review.id}
            name={review.milestone ?? <Words weight="600">{all.review}</Words>}
            note={<Lines of={[review.milestone ? all.review : null, <Whose key="project">{project.name}</Whose>]} />}
            open={opens(project.id).href('/today/review')}
            caret
          />
        ))}
        {of.people.map((project) => (
          <Row key={project.id} name={<Words weight="600">{say.foot.people}</Words>} note={<Whose>{project.name}</Whose>} open={opens(project.id).today('?people=open')} caret />
        ))}
      </Rows>
    </Panel>
  );
}

/** What changed on each project since the reader last cleared its list, project by project. */
function News({ of, open, onClose, at: { m, say } }: PanelOf) {
  const opens = useOpens();
  const live = of.digests.filter((d) => d.since).map(({ project, role }) => ({ id: project.id, name: project.name, role }));
  // The projects it opened with: one whose list was cleared stays until the panel is left.
  const [held, setHeld] = useState<typeof live | null>(null);
  if (open && !held) setHeld(live);
  if (!open && held) setHeld(null);
  const projects = held ?? live;
  return (
    <Panel open={open} onClose={onClose} title={say.foot.since}>
      {projects.length ? (
        <View style={{ gap: 32 }}>
          {projects.map((project) => (
            <InProject key={project.id} projectId={project.id}>
              <NewsOf project={project} opens={opens(project.id)} shut={onClose} />
            </InProject>
          ))}
        </View>
      ) : (
        <Words>{m.since.nothingNew}</Words>
      )}
    </Panel>
  );
}

function NewsOf({ project, opens, shut }: { project: { id: string; name: string; role: ProjectRole }; opens: OpensOf; shut: () => void }) {
  const { m } = useLook();
  const since = useSince({ projectId: project.id, space: project.role === 'sponsor' ? 'sponsor_home' : 'today', away: true, open: shut, openTask: opens.task, go: (to) => ('task' in to ? opens.task(to.task) : opens.href(to.href)), shut });
  const { list, markAll } = since;
  return (
    <View role="region" aria-label={project.name}>
      <Words as="name" record heading={2}>
        {project.name}
      </Words>
      <SinceLines of={since} label={project.name} />
      {markAll.offered && list.data?.lines.length ? (
        <Act small onPress={markAll.run}>
          {m.since.markAll}
        </Act>
      ) : null}
    </View>
  );
}
