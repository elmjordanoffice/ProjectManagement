import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Matter, ProjectRole } from '@almodeer/domain';
import { benefitDueLine, slipLateness } from '@almodeer/i18n';
import { Act, Acts, Band, Col, Cols, DatedRow, Facts, Heading, Lines, Loading, Locked, NotLoaded, Panel, Pile, Row, Rows, useLook, usePage, Words } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { InProject } from '../../state/session';
import { SinceLines } from '../Panels';
import { useSince } from '../useSince';
import { silences, silenceSaid, waitedOn, type RowAt } from './across';
import { FromEarlier } from './Lessons';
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

/** What is quieter than the list, and its ways out: whom the reader keeps waiting, who hasn't been heard from, and a lesson that fits. */
export function Rest(rest: RestOf) {
  const { of, today, at, matters } = rest;
  const { layout } = useLook();
  const { wide } = usePage();
  const waits = waitedOn(of.digests, matters);
  const unheard = silences(of.digests);
  const lesson = of.digests.some((d) => d.offers?.lesson);
  const left = waits.length > 0 || unheard.length > 0 || of.archived.length > 0;
  // A lesson that was answered on this visit is still there, so the part that holds it stays once it has been.
  const [had, setHad] = useState(lesson);
  if (lesson && !had) setHad(true);
  const parts = left || had || of.quiet.error !== null || of.quiet.loading;
  return (
    <Band close={!parts}>
      {of.quiet.loading ? (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 2 }]} />
      ) : (
        <Cols>
          {left ? (
            <Col of={had ? 7 : 12}>
              <Pile>
                {waits.length ? <Waits of={waits} today={today} at={at} /> : null}
                {unheard.length ? <Unheard of={unheard} today={today} at={at} /> : null}
                {of.archived.length ? <Archived {...rest} /> : null}
              </Pile>
            </Col>
          ) : null}
          {had ? (
            <Col of={left ? 5 : 7}>
              <View style={{ paddingStart: wide && left ? 40 : 0 }}>
                <FromEarlier digests={of.digests} at={at} />
              </View>
            </Col>
          ) : null}
        </Cols>
      )}
      {of.quiet.error ? (
        <View style={{ marginTop: left || had ? 32 : 0 }}>
          <NotLoaded error={of.quiet.error} onRetry={of.quiet.again} />
        </View>
      ) : null}
      <View style={{ marginTop: parts ? (layout === 'phone' ? 36 : 44) : 12 }}>
        <Foot {...rest} />
      </View>
    </Band>
  );
}

function Quiet({ title, end, children }: { title: string; end?: ReactNode; children: ReactNode }) {
  return (
    <View role="region" aria-label={title}>
      <Heading end={end}>{title}</Heading>
      <View style={{ marginTop: 4 }}>{children}</View>
    </View>
  );
}

/** Whose work it is said of, last and quietest. */
const Whose = ({ children }: { children: string }) => (
  <Words as="note" tone="mute" record>
    {children}
  </Words>
);

/** The reader's own work that others wait on. How many wait is said and never who: nobody's name goes with them from one project to another. */
function Waits({ of, today, at: { all, locale } }: { of: ReturnType<typeof waitedOn>; today: string; at: RowAt }) {
  const { layout, scale } = useLook();
  const opens = useOpens();
  const phone = layout === 'phone';
  return (
    <Quiet title={all.waits.title}>
      <Rows>
        {of.map(({ project, of: c }) => {
          const act = (
            <Act small={phone} {...opens(project.id).task(c.taskId)} said={all.aboutOf(all.waits.needs, c.name)}>
              {all.waits.needs}
            </Act>
          );
          return (
            <DatedRow
              key={`${project.id} ${c.taskId}`}
              when={{ on: c.due!, or: c.otherDue }}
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
                            {slipLateness(locale, c.lateBy)}
                          </Words>
                        ) : null,
                        all.waiting(c.waiting),
                      ].filter(Boolean)}
                    />,
                    <Whose key="project">{project.name}</Whose>,
                  ]}
                />
              }
              // The row is as tall as its words, whatever the hand is given to press; under them, it needs the room.
              {...(phone || scale >= 1.6 ? { acts: act } : { end: <View style={{ marginVertical: -12 }}>{act}</View> })}
            />
          );
        })}
      </Rows>
    </Quiet>
  );
}

/** How many silences stand on the page before the rest are asked for. */
const SHOWN = 4;

function Unheard({ of, today, at: { all, m } }: { of: ReturnType<typeof silences>; today: string; at: RowAt }) {
  const { layout } = useLook();
  const opens = useOpens();
  const [every, setEvery] = useState(false);
  const shown = every ? of : of.slice(0, SHOWN);
  const only = of.every(({ project }) => project.id === of[0]!.project.id) ? of[0]!.project.id : null;
  const page = (projectId: string) => opens(projectId).href(PAGE_HREF.notHeard);
  return (
    <Quiet
      title={m.notHeard.title}
      end={
        only ? (
          <Act small={layout === 'phone'} {...page(only)} said={all.aboutOf(all.silence.page, m.notHeard.title)}>
            {all.silence.page}
          </Act>
        ) : undefined
      }
    >
      <Rows>
        {shown.map(({ project, of: line, about }) => (
          <DatedRow key={`${project.id} ${line.key}`} when={{ on: line.neededOn }} today={today} name={line.name} note={<Lines of={[about.length ? <Facts key="about" of={about.map((name) => <Whose key={name}>{name}</Whose>)} /> : null, silenceSaid(line, all), <Whose key="project">{project.name}</Whose>]} />} open={page(project.id)} />
        ))}
      </Rows>
      {of.length > shown.length ? (
        <Act small onPress={() => setEvery(true)}>
          {all.moreSilent(of.length - shown.length)}
        </Act>
      ) : null}
    </Quiet>
  );
}

/** Values still due on projects that are archived. They need nobody by a day, so they are not counted. */
function Archived({ of, at: { all, locale }, today, open }: RestOf) {
  return (
    <Quiet title={all.archived}>
      <Rows>
        {of.archived.flatMap(({ project, due }) =>
          due.map((value) => (
            <DatedRow
              key={value.benefitId}
              when={{ on: value.since }}
              today={today}
              name={<Words weight="500">{benefitDueLine(locale, value.title, value.every, value.period)}</Words>}
              note={<Whose>{project.name}</Whose>}
              open={{ onPress: () => open({ projectId: project.id, form: { value: value.benefitId } }) }}
            />
          )),
        )}
      </Rows>
    </Quiet>
  );
}

const MANAGES = ['manager', 'co_manager'];

/** What only the reader may see, folded and by project; and what changed. */
function Foot({ of, at }: RestOf) {
  const { all, say } = at;
  const opens = useOpens();
  const [news, setNews] = useState(false);
  const reviews = of.digests.flatMap(({ project, reviews: ready }) => ready.map((review) => ({ project, review })));
  const since = (
    <Act small onPress={() => setNews(true)}>
      {say.foot.since}
    </Act>
  );
  return (
    <>
      {of.projects.some((p) => p.myRole !== null && MANAGES.includes(p.myRole)) ? (
        <Locked end={since}>
          <View style={{ paddingStart: 32 }}>
            {reviews.length || of.people.length ? (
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
            ) : (
              <Words as="note" tone="mute" style={{ paddingVertical: 10 }}>
                {all.nothingPrivate}
              </Words>
            )}
          </View>
        </Locked>
      ) : (
        <Acts>{since}</Acts>
      )}
      <News of={of} open={news} onClose={() => setNews(false)} at={at} />
    </>
  );
}

/** What changed on each project since the reader last cleared its list, project by project. */
function News({ of, open, onClose, at: { m, say } }: { of: AllDay; open: boolean; onClose: () => void; at: RowAt }) {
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
