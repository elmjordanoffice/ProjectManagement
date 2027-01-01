import { isValidElement, useState, type ReactElement, type ReactNode } from 'react';
import { View } from 'react-native';
import { GUEST_PROJECT_ROLES, type Matter, type MatterPerson, type OpenQuestion, type ProjectRole } from '@almodeer/domain';
import { interpolate, mineDayWords, personName } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Act, Acts, Done, Facts, Go, LateRows, LeadFoot, LeadLine, Lines, NotSaved, Row, Rows, Second, SourceLink, Third, Tile, useLook, usePage, useRest, Words, type LateRow as LateLine, type LeadLineProps, type Press, type SecondProps } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import type { Over } from '../day';
import { useDayActs } from '../dayData';
import { faceOf } from '../faces';
import { dueDay } from '../due';
import { isLate, useAsk, type LateMatter } from '../manager/ask';
import { questionTitle, sourcesOf } from '../manager/asking';
import { leaving } from '../leave';
import { matterSays, spoken } from '../says';
import type { Visit } from '../visit';
import { rowActs, rowSaid, type RowAt, type RowNote, type RowOpens } from './across';
import { useOpens } from './useOpens';

/** What a row opens over the list, for its own project. `leaves`: the matter can be left for this week there, where the way in doesn't offer it. */
export type OverList = { projectId: string } & ({ matter: string; name: string; leaves: boolean } | { form: Over } | { matter: string; /** The late work whose letter is read. */ letter: string });

export interface MatterOf {
  matter: Matter;
  project: { id: string; name: string; role: ProjectRole | null };
  /** The project's own part of what was done on this visit. */
  visit: Visit;
  at: RowAt;
  me: string;
  open: (over: OverList) => void;
}


/** How many late tasks the dark tile shows; the others are behind its second button. */
const PROVED = 2;

/** What comes first of everything that needs the reader, on whichever project: the page's one dark tile and its one orange action. */
export function FirstTile({ of, size }: { of: MatterOf; size: TileSize }) {
  const { layout, rtl } = useLook();
  const phone = layout === 'phone';
  const { matter, at, project } = of;
  // How late a thing is, it says itself; a day that is still to come stands beside whose it is.
  const day: RowNote[] = matter.on && matter.state !== 'late' ? [{ words: at.all.byDay(matter.on) }] : [];
  // Over a small phone's late tasks it would push the action under the tab bar.
  const over = !phone || !isLate(matter);
  const whose = <View style={over ? { marginBottom: phone ? 2 : 8 } : { marginTop: 14 }}>{notesOf([{ words: project.name, record: true }, ...day], rtl)}</View>;
  return (
    <Tile tone="lead" size={size}>
      {over ? whose : null}
      {isLate(matter) ? <LateFirst {...of} matter={matter} /> : <PlainFirst {...of} />}
      {over ? null : whose}
    </Tile>
  );
}

/** The figure and what it counts, where the first thing is a number of late tasks or of facts; otherwise its own words. */
function lineOf(matter: Matter, at: RowAt, waiting: number): LeadLineProps {
  const { say } = at;
  if (matter.kind === 'chain') return say.waitsOn(matter.holds, matter.tasks.length);
  if (matter.kind === 'late') return say.lateTasks(matter.tasks.length);
  if (matter.kind === 'facts') return say.factsToCheck(matter.count);
  return { words: spoken(matterSays(matter, at, waiting)) };
}

/** Late work: who has it, how late it is, and the question that would move it. */
function LateFirst(of: MatterOf & { matter: LateMatter }) {
  const { matter, project, at, me } = of;
  const { layout } = useLook();
  const { say } = at;
  const opens = useOpens()(project.id);
  const late = useLate(of);
  const { tasks } = matter;
  const phone = layout === 'phone';
  return (
    <>
      <LeadLine {...lineOf(matter, at, 0)} />
      <LateRows rows={tasks.slice(0, PROVED).map((t) => ({ id: t.taskId, who: faceOf(t.owners[0], me), name: t.name, days: t.daysLate, late: say.late(t.daysLate, t.milestone), since: say.known(t), open: opens.task(t.taskId) }))} />
      {late.failed}
      <LeadFoot done={late.said && { ...late.said, landing: matter.key }}>
        {late.act ? <Go arrow {...late.act} wide={phone} /> : null}
        {late.write ? <Second {...late.write} wide={phone} /> : null}
        <Second {...(tasks.length === 1 ? opens.task(tasks[0]!.taskId) : opens.href(`${PAGE_HREF.commitments}?view=list&filter=risk`))} wide={phone}>
          {say.openTasks(tasks.length)}
        </Second>
      </LeadFoot>
    </>
  );
}

function PlainFirst(of: MatterOf) {
  const { matter, project, visit, at, me } = of;
  const { layout, rtl } = useLook();
  const { all, say } = at;
  const opens = useOpens()(project.id);
  const acts = useDayActs(project.id, at.today);
  const { said, waiting, ways, did, error } = useMatter(of, { leaves: false });
  const leave = leaving(matter, { acts, say });
  const phone = layout === 'phone';
  const [first, ...more] = ways;
  const late = matter.kind === 'own' && matter.state === 'late' ? matter : null;
  const guest = project.role !== null && GUEST_PROJECT_ROLES.includes(project.role);
  return (
    <>
      <LeadLine {...lineOf(matter, at, waiting.length)} />
      {late ? (
        // Whoever is asked from outside doesn't read the plan, so the work itself opens where they answer.
        <LateRows rows={[ownRow(late, { all, say, me, side: project.role === 'client_rep' ? 'client' : guest ? 'vendor' : 'internal', open: guest && first ? first.to : opens.task(late.commitment.taskId) })]} />
      ) : (
        <View style={{ marginTop: 14, gap: 2 }}>
          {said.record ? (
            <Words as="name" record="whole" heading={3} balance>
              {said.name}
            </Words>
          ) : null}
          {waiting[0] ? <FirstQuestion of={waiting[0]} at={at} /> : notesOf(said.notes, rtl)}
        </View>
      )}
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot>
        {did ? (
          <Done {...did} landing={matter.key} />
        ) : (
          <>
            {first ? (
              <Go arrow {...first.to} wide={phone} landing={matter.key} said={at.all.aboutOf(first.words, said.name)}>
                {first.words}
              </Go>
            ) : null}
            {more.map(({ words, to }) => (
              <Second key={words} {...to} wide={phone} said={at.all.aboutOf(words, said.name)}>
                {words}
              </Second>
            ))}
            {leave ? (
              <Third landing={first ? undefined : matter.key} onPress={() => void visit.act(matter.key, leave.does)}>
                {leave.words}
              </Third>
            ) : null}
          </>
        )}
      </LeadFoot>
    </>
  );
}

/** The reader's own late work, as the dark tile draws anybody's: the days it is late, who waits on it and who asked. */
const ownRow = ({ commitment, askedBy, askedOn }: Extract<Matter, { kind: 'own' }>, { all, say, me, side, open }: Pick<RowAt, 'all' | 'say'> & { me: string; side: MatterPerson['side']; open: Press }): LateLine => ({
  id: commitment.taskId,
  who: faceOf({ name: me, side }, me),
  name: commitment.name,
  days: commitment.lateBy,
  late: say.late(commitment.lateBy, commitment.milestone),
  note: commitment.waiting ? all.waiting(commitment.waiting) : all.dueOf(dueDay({ ...commitment, due: commitment.due! })),
  since: askedBy && askedOn ? all.askedByOf(askedBy, askedOn) : undefined,
  open,
});

/** How many rows stand before the rest are asked for. */
const SHOWN = 3;

/** Everything else that needs the reader, in one list by day, whichever project it stands on. What was dealt with keeps its place. */
export function OthersTile({ of, size, whole, onWhole }: { of: readonly MatterOf[]; size: TileSize; whole: boolean; onWhole: () => void }) {
  const [first] = of;
  const rest = useRest();
  if (!first) return null;
  const { all, say } = first.at;
  // The way to one more would take as much room as the one does.
  const shown = whole || of.length === SHOWN + 1 ? of : of.slice(0, SHOWN);
  const left = of.length - shown.length;
  const name = say.othersNeed(of.length);
  return (
    <Tile size={size} name={name}>
      <Rows label={name}>
        {shown.map((one) => (isLate(one.matter) ? <LateRow key={`${one.project.id}/${one.matter.key}`} {...one} matter={one.matter} /> : <PlainRow key={`${one.project.id}/${one.matter.key}`} {...one} />))}
      </Rows>
      {left > 0 ? (
        <Acts>
          <Act small onPress={() => rest(rowKey(of[shown.length]!), onWhole)}>
            {all.moreThings(left)}
          </Act>
        </Acts>
      ) : null}
    </Tile>
  );
}

/** From this width a row has what can be done at its end; in a narrower tile it stands under it. */
const ROOMY = 720;

const rowKey = ({ matter, project }: Pick<MatterOf, 'matter' | 'project'>) => `matter:${project.id}/${matter.key}`;

/** The thing, why, whose project it is on and its day; then what to do about it. */
function Laid({ of: { matter, project, at }, name, notes, acts, under }: { of: MatterOf; name: ReactNode; /** Its facts, or a line of its own. */ notes: readonly RowNote[] | ReactElement; acts: ReactNode; /** What a press failed with. */ under?: ReactNode }) {
  const { rtl, scale } = useLook();
  const { width } = usePage();
  const roomy = width / scale >= ROOMY;
  const whose: RowNote = { words: project.name, record: true };
  const day = (
    <Words as="note" weight="600" tone={matter.state === 'late' ? 'lateInk' : 'mute'} align="end" piece style={roomy ? { minWidth: 76 * scale } : undefined}>
      {at.all.day(matter)}
    </Words>
  );
  return (
    <View style={{ paddingBottom: roomy ? 0 : 6 }}>
      <Row
        landing={rowKey({ matter, project })}
        name={name}
        // A decision they have to make is asked in its own words, all of them.
        whole={matter.kind === 'decide'}
        note={isValidElement(notes) ? <Lines of={[notes, notesOf([whose], rtl)]} /> : notesOf([...(notes as readonly RowNote[]), whose], rtl)}
        end={
          roomy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, marginVertical: -8 }}>
              {acts}
              {day}
            </View>
          ) : (
            day
          )
        }
      />
      {roomy ? null : <View style={{ marginTop: -6 }}>{acts}</View>}
      {under}
    </View>
  );
}

function PlainRow(of: MatterOf) {
  const { matter, at } = of;
  const { said, waiting, ways, did, error } = useMatter(of, { leaves: true });
  return (
    <Laid
      of={of}
      name={said.record ? said.name : <Words weight="600">{said.name}</Words>}
      notes={waiting[0] ? <FirstQuestion of={waiting[0]} at={at} /> : said.notes}
      acts={
        did ? (
          <Done {...did} landing={matter.key} />
        ) : (
          <Acts>
            {ways.map(({ words, to }, i) => (
              <Act key={words} small {...to} {...(i ? {} : { landing: matter.key })} said={at.all.aboutOf(words, said.name)}>
                {words}
              </Act>
            ))}
          </Acts>
        )
      }
      under={error ? <NotSaved error={error} /> : null}
    />
  );
}

/** Late work on another project: asked about from the row itself. */
function LateRow(of: MatterOf & { matter: LateMatter }) {
  const { matter, at } = of;
  const { all, say } = at;
  const { locale } = useLook();
  const { said, saidOf, act, write, failed } = useLate(of);
  const { name } = rowSaid(matter, at);
  const { tasks } = matter;
  // Each on a line of its own, how late it is before who has it: the work is late, not they.
  const late = tasks.slice(0, PROVED).map((t) => (
    <Facts
      key={t.taskId}
      of={[
        <Words key="late" as="note" weight="600" tone="lateInk" piece>
          {say.late(t.daysLate, t.milestone)}
        </Words>,
        t.owners[0] && personName(locale, t.owners[0].name),
      ]}
    />
  ));
  const letter = write ? <Act small {...write} said={all.aboutOf(write.children, name)} /> : null;
  const notes = said && !act ? [{ words: all.askedOf(saidOf) }] : <Lines of={[...late, tasks.length > late.length ? all.moreOf(tasks.length - late.length) : null]} />;
  return (
    <Laid
      of={of}
      name={<Words weight="600">{name}</Words>}
      notes={notes}
      acts={
        act ? (
          <Acts>
            <Act small {...act} said={all.aboutOf(act.children, name)} />
            {letter}
          </Acts>
        ) : said ? (
          <Done {...said} landing={matter.key} />
        ) : null
      }
      under={
        <>
          {act && said ? <Done {...said} landing={`${matter.key}:said`} /> : null}
          {act || !letter ? null : <Acts>{letter}</Acts>}
          {failed}
        </>
      }
    />
  );
}

/** What is said of a matter that isn't late work, the ways to deal with it, and what was done. */
function useMatter({ matter, project, visit, at, open }: MatterOf, { leaves }: { leaves: boolean }) {
  const opens = useOpens()(project.id);
  const waiting = matter.kind === 'questions' ? visit.questions.filter((q) => !visit.settled(q.key)) : [];
  const said = rowSaid(matter, at, waiting.length);
  const mine = mineDayWords(at.locale, at.today).row;
  const does = (to: RowOpens): Press => {
    if ('today' in to) return opens.today(to.today);
    if ('href' in to) return opens.href(to.href);
    if ('task' in to) return opens.task(to.task, to.part);
    return { onPress: () => open({ projectId: project.id, ...('form' in to ? { form: to.form === 'value' ? { value: to.benefitId } : to.form } : { matter: matter.key, name: said.name, leaves }) }) };
  };
  const ways = rowActs(matter, at, project.role, { late: mine.sayWhen, open: mine.asIs }).map(({ words, opens: to }) => ({ words, to: does(to) }));
  return { said, waiting, ways, ...visit.of(matter.key) };
}

/** Asking whoever has late work for a date, giving one for the reader's own, and the letter to whoever the app can't reach, which leads where it is all there is. */
function useLate({ matter, project, visit, at, me, open }: MatterOf & { matter: LateMatter }) {
  const { say } = at;
  const acts = useDayActs(project.id, at.today);
  const opens = useOpens()(project.id);
  const { ask, write, yours, said, saidOf, error } = useAsk({ matter, projectId: project.id, acts, visit, say, today: at.today, me, onWrite: (letter) => open({ projectId: project.id, matter: matter.key, letter }) });
  const own: SecondProps | null = yours.length ? { children: say.ask.yours, landing: matter.key, ...opens.task(yours[0]!.taskId) } : null;
  // Once somebody was asked, the letter to another is beside what was done; before that it leads where it is all there is.
  const act = ask ?? own ?? (said ? null : (write ?? { children: say.openTasks(1), landing: matter.key, ...opens.task(matter.tasks[0]!.taskId) }));
  return { said, saidOf, act, write: act === write ? null : write, failed: error ? <NotSaved error={error} /> : null };
}

/** What is said of a matter, as its row takes it: facts beside each other. */
function notesOf(of: readonly RowNote[], rtl: boolean) {
  if (!of.length) return null;
  const say = (note: RowNote) => (
    <Words key={note.words} as="note" tone={note.late ? 'lateInk' : 'mute'} weight={note.late ? '600' : undefined} record={note.record}>
      {note.words}
    </Words>
  );
  // What somebody typed runs its own way, so in Arabic it has a line to itself.
  if (!rtl || !of.some((note) => note.record)) return <Facts of={of.map(say)} />;
  const lines = of.reduce<RowNote[][]>((all, note) => (note.record || !all.length || all.at(-1)![0]!.record ? [...all, [note]] : [...all.slice(0, -1), [...all.at(-1)!, note]]), []);
  return <Lines of={lines.map((line) => (line[0]!.record ? say(line[0]!) : <Facts key={line[0]!.words} of={line.map(say)} />))} />;
}

/** The question that comes before the others, and where the contract raises it. */
function FirstQuestion({ of, at: { locale, say, all } }: { of: OpenQuestion; at: RowAt }) {
  const [source] = sourcesOf(locale, of);
  return (
    <Words as="note" tone="mute">
      {interpolate(all.first, { question: questionTitle(locale, say, of) })}
      {source ? (
        <>
          {' '}
          <SourceLink source={source} />
        </>
      ) : null}
    </Words>
  );
}

/** Whether the list was opened whole. It then needs the page's width, and so does the tile over it. */
export const useWholeList = () => {
  const [whole, setWhole] = useState(false);
  return { whole, onWhole: () => setWhole(true) };
};
