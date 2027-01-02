import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Matter, ProjectRole } from '@almodeer/domain';
import { benefitDueLine, knowledgePageWords, partyDayWords, termName, type AllDayWords } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Act, Acts, DatedRow, Facts, Lines, Loading, NotLoaded, Panel, Row, Rows, Tile, useGrows, useLook, Words } from '../../kit';
import { itemHref } from '../../knowledge/place';
import { PAGE_HREF } from '../../shell/navOrder';
import { InProject } from '../../state/session';
import { SinceLines } from '../Panels';
import { dueDay } from '../due';
import { FootWays } from '../Parts';
import { useSince } from '../useSince';
import { comesNext, silences, silenceSaid, waitedOn, type RowAt } from './across';
import { LessonTile } from './Lessons';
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
interface Part<T> extends Pick<RestOf, 'today' | 'at'> {
  of: readonly T[];
  size: TileSize;
}

/** What is quieter than the list, and its ways out: what comes next from a client's or a vendor's side, whom the reader keeps waiting, who hasn't been heard from, and a lesson that fits. */
export function Rest(rest: RestOf) {
  const { of, today, at, matters } = rest;
  const next = comesNext(of.digests, matters, today);
  const waits = waitedOn(of.digests, matters);
  const unheard = silences(of.digests);
  const lesson = of.digests.some((d) => d.offers?.lesson);
  // A lesson that was answered on this visit is still there, so its tile stays once it has been.
  const [had, setHad] = useState(lesson);
  if (lesson && !had) setHad(true);
  const { quiet } = of;
  const parts: ((size: TileSize) => ReactNode)[] = quiet.loading
    ? []
    : [
        ...(next.length ? [(size: TileSize) => <Next key="next" of={next} today={today} at={at} size={size} />] : []),
        ...(waits.length || of.toCheck.length ? [(size: TileSize) => <Waits key="waits" of={waits} toCheck={of.toCheck} today={today} at={at} size={size} />] : []),
        ...(unheard.length ? [(size: TileSize) => <Unheard key="unheard" of={unheard} today={today} at={at} size={size} />] : []),
        ...(of.archived.length ? [(size: TileSize) => <Archived key="archived" size={size} {...rest} />] : []),
        ...(had ? [(size: TileSize) => <LessonTile key="lesson" digests={of.digests} at={at} size={size} />] : []),
      ];
  return (
    <>
      {parts.map((part, i) => part(i === parts.length - 1 && i % 2 === 0 ? 'full' : 'half'))}
      {quiet.loading || quiet.error ? (
        <Tile size="full">{quiet.loading ? <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 2 }]} /> : <NotLoaded error={quiet.error} onRetry={quiet.again} />}</Tile>
      ) : null}
      <Foot {...rest} />
    </>
  );
}

/** Whose work it is said of, last and quietest. */
const Whose = ({ children }: { children: string }) => (
  <Words as="note" tone="mute" record>
    {children}
  </Words>
);

/** How many rows stand in a tile before the rest are asked for. */
const SHOWN = 3;

/** The rows of a tile, and the rest of them once they are asked for. One more than its few is no fewer lines than the way to it. */
function Few({ all, children }: { all: AllDayWords; children: readonly ReactNode[] }) {
  const [every, setEvery] = useState(false);
  const grows = useGrows();
  const shown = every || children.length === SHOWN + 1 ? children : children.slice(0, SHOWN);
  return (
    <>
      <Rows>{shown}</Rows>
      {children.length > shown.length ? (
        <Acts>
          <Act small onPress={() => grows(() => setEvery(true))}>
            {all.moreThings(children.length - shown.length)}
          </Act>
        </Acts>
      ) : null}
    </>
  );
}

/** What comes next from the reader's side on each project, and what it needs first, as the project's own page says it. */
function Next({ of, today, at: { all, locale }, size }: Part<ReturnType<typeof comesNext>[number]>) {
  const opens = useOpens();
  const party = partyDayWords(locale, today);
  return (
    <Tile size={size} name={all.next}>
      <Few all={all}>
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
      </Few>
    </Tile>
  );
}

/**
 * What a colleague asked the reader to check in the Library, whose words stay in the organisation and on no project; then the
 * reader's own work that others wait on. How many wait is said and never who: nobody's name goes with them from one project to another.
 */
function Waits({ of, toCheck, today, at: { all, locale, m, say }, size }: Part<ReturnType<typeof waitedOn>[number]> & Pick<AllDay, 'toCheck'>) {
  const opens = useOpens();
  return (
    <Tile size={size} name={all.waits.title}>
      <Few all={all}>
        {toCheck.map((item) => (
          <Row
            key={item.id}
            name={termName(locale, item)}
            note={<Lines of={[say.fill(knowledgePageWords(locale).item.someAsked, { name: say.person(item.asked.by), date: say.date(item.asked.on) }), <Whose key="where">{m.knowledge.title}</Whose>]} />}
            open={{ href: itemHref(item.id) }}
            caret
          />
        ))}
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
      </Few>
    </Tile>
  );
}

function Unheard({ of, today, at: { all, m }, size }: Part<ReturnType<typeof silences>[number]>) {
  const opens = useOpens();
  const only = of.every(({ project }) => project.id === of[0]!.project.id) ? of[0]!.project.id : null;
  const page = (projectId: string) => opens(projectId).href(PAGE_HREF.notHeard);
  return (
    <Tile size={size} name={m.notHeard.title} open={only ? { words: all.aboutOf(all.silence.page, m.notHeard.title), ...page(only) } : undefined}>
      <Few all={all}>
        {of.map(({ project, of: line, about }) => (
          <DatedRow key={`${project.id} ${line.key}`} when={{ on: line.neededOn }} today={today} name={line.name} note={<Lines of={[about.length ? <Facts key="about" of={about.map((name) => <Whose key={name}>{name}</Whose>)} /> : null, silenceSaid(line, all), <Whose key="project">{project.name}</Whose>]} />} open={page(project.id)} caret />
        ))}
      </Few>
    </Tile>
  );
}

/** Values still due on projects that are archived. They need nobody by a day, so they are not counted. */
function Archived({ of, at: { all, locale }, today, open, size }: RestOf & { size: TileSize }) {
  return (
    <Tile size={size} name={all.archived}>
      <Few all={all}>
        {of.archived.flatMap(({ project, due }) =>
          due.map((value) => (
            <DatedRow
              key={value.benefitId}
              when={{ on: value.since }}
              today={today}
              name={<Words weight="500">{benefitDueLine(locale, value.title, value.every, value.period)}</Words>}
              note={<Whose>{project.name}</Whose>}
              open={{ onPress: () => open({ projectId: project.id, form: { value: value.benefitId } }) }}
              caret
            />
          )),
        )}
      </Few>
    </Tile>
  );
}

const MANAGES = ['manager', 'co_manager'];

/** What only the reader may see, for a screen that is shared; and what changed. */
function Foot({ of, at }: RestOf) {
  const { say } = at;
  const [over, setOver] = useState<'private' | 'news' | null>(null);
  const shut = () => setOver(null);
  const manages = of.projects.some((p) => p.myRole !== null && MANAGES.includes(p.myRole));
  return (
    <>
      <FootWays ways={[manages ? { words: say.tiles.private, onPress: () => setOver('private') } : null, { words: say.foot.since, onPress: () => setOver('news') }]} />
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
