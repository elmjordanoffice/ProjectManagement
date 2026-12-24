import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { Matter, MatterTask, OpenQuestion, ProjectRole } from '@almodeer/domain';
import { interpolate, mineDayWords, slipLateness } from '@almodeer/i18n';
import { Face, Tick } from '../../drawings';
import { Act, Acts, Done, Facts, Go, Lines, NotSaved, SourceLink, useLook, usePage, Words, type ActProps, type Press } from '../../kit';
import type { Over } from '../day';
import { useDayActs } from '../dayData';
import { faceOf } from '../faces';
import { useAsk, type LateMatter } from '../manager/ask';
import { questionTitle, sourcesOf } from '../manager/asking';
import type { Visit } from '../visit';
import { rowActs, rowSaid, type RowAt, type RowNote, type RowOpens } from './across';
import { useOpens } from './useOpens';

/** What a row opens over the list, for its own project. */
export type OverList = { projectId: string } & ({ matter: string; name: string } | { form: Over });

interface RowOf {
  matter: Matter;
  project: { id: string; name: string; role: ProjectRole | null };
  /** The project's own part of what was done on this visit. */
  visit: Visit;
  at: RowAt;
  me: string;
  /** The first of the list. When it is late it carries its proof and the page's one orange button. */
  first: boolean;
  open: (over: OverList) => void;
}

/** The day, the project, what it is, why, and what to do about it. */
export function MatterRow(row: RowOf) {
  return row.matter.kind === 'chain' || row.matter.kind === 'late' ? <LateRow {...row} matter={row.matter} /> : <PlainRow {...row} />;
}

/** The column of days, and what stands between it and the names. */
const DAYS = 112;
const GAP = 20;

function Laid({ row: { matter, project, at, first }, name, record = false, notes, children, acts, under }: { row: RowOf; name: string; record?: boolean; notes?: ReactNode; children?: ReactNode; acts: ReactNode; /** What a press failed with. */ under?: ReactNode }) {
  const { c, layout, scale } = useLook();
  const phone = layout === 'phone';
  // In large letters a tablet has no room for three columns: the name would be cut to make room for what can be done.
  const stacked = phone || scale >= (layout === 'tablet' ? 1.25 : 1.6);
  const day = (
    <Words as={phone ? 'note' : 'body'} weight="600" tight style={stacked ? undefined : { width: DAYS * scale }}>
      {at.all.day(matter)}
    </Words>
  );
  const whose = (
    <Words as="small" weight="400" tone="mute" record style={stacked ? { flexShrink: 1 } : undefined}>
      {project.name}
    </Words>
  );
  const what = (
    <>
      <Words as="name" heading={2} record={record ? 'whole' : undefined} balance>
        {name}
      </Words>
      {notes ? <View style={{ maxWidth: 640 * scale }}>{notes}</View> : null}
      {children}
    </>
  );
  const rule = first ? { paddingBottom: phone ? 16 : 18 } : { borderTopWidth: 1, borderColor: c.hair, paddingVertical: phone ? 16 : 18 };
  if (stacked) {
    return (
      <View role="listitem" style={[rule, { gap: 2 }]}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
          {day}
          {whose}
        </View>
        {what}
        {/* The orange button keeps clear of what it asks about. */}
        <View style={children ? { marginTop: 18, marginBottom: 8 } : { marginTop: 6 }}>{acts}</View>
        {under}
      </View>
    );
  }
  return (
    <View role="listitem" style={[rule, { flexDirection: 'row', alignItems: 'baseline', gap: GAP }]}>
      {day}
      <View style={{ flex: 1, minWidth: 0 }}>
        {whose}
        {what}
        {under}
      </View>
      <View style={{ marginVertical: -10, maxWidth: '46%' }}>{acts}</View>
    </View>
  );
}

function Notes({ of }: { of: readonly RowNote[] }) {
  const { rtl } = useLook();
  if (!of.length) return null;
  const say = (note: RowNote) => (
    <Words key={note.words} as="note" tone={note.late ? 'lateInk' : 'mute'} weight={note.late ? '600' : undefined} record={note.record}>
      {note.words}
    </Words>
  );
  const facts = <Facts of={of.filter((note) => !rtl || !note.record).map(say)} />;
  // What somebody typed runs its own way, so in Arabic it has a line to itself.
  return rtl && of.some((note) => note.record) ? <Lines of={[...of.filter((note) => note.record).map(say), of.some((note) => !note.record) ? facts : null]} /> : facts;
}

/** The page's one orange button, or a row's plain one. */
function Does({ orange, ...act }: ActProps & { orange: boolean }) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  return orange ? <Go {...act} wide={phone} /> : <Act {...act} small={phone} />;
}

function PlainRow(row: RowOf) {
  const { matter, project, visit, at, open } = row;
  const { locale } = useLook();
  const opens = useOpens()(project.id);
  const waiting = matter.kind === 'questions' ? visit.questions.filter((q) => !visit.settled(q.key)) : [];
  const said = rowSaid(matter, at, waiting.length);
  const { did, error } = visit.of(matter.key);
  const mine = mineDayWords(locale, at.today).row;
  const does = (to: RowOpens): Press => {
    if ('today' in to) return opens.today(to.today);
    if ('href' in to) return opens.href(to.href);
    if ('task' in to) return opens.task(to.task);
    return { onPress: () => open({ projectId: project.id, ...('form' in to ? { form: to.form === 'value' ? { value: to.benefitId } : to.form } : { matter: matter.key, name: said.name }) }) };
  };
  return (
    <Laid
      row={row}
      name={said.name}
      record={said.record}
      notes={waiting[0] ? <FirstQuestion of={waiting[0]} at={at} /> : <Notes of={said.notes} />}
      acts={
        did ? (
          <Done {...did} landing={matter.key} />
        ) : (
          <Acts>
            {rowActs(matter, at, project.role, { late: mine.sayWhen, open: mine.asIs }).map(({ words, opens: to }, i) => (
              <Does key={words} orange={row.first && matter.state === 'late' && i === 0} {...does(to)} {...(i ? {} : { landing: matter.key })} said={at.all.aboutOf(words, said.name)}>
                {words}
              </Does>
            ))}
          </Acts>
        )
      }
      under={error ? <NotSaved error={error} /> : null}
    />
  );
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

/** How many late tasks stand in the first row; the others are counted. */
const PROVED = 3;

/** Late work: asked about from the row itself. What was asked waits for someone else, so its proof steps back. */
function LateRow(row: RowOf & { matter: LateMatter }) {
  const { matter, project, visit, at, me, first } = row;
  const { say, all, locale } = at;
  const { layout } = useLook();
  const acts = useDayActs(project.id, at.today);
  const opens = useOpens()(project.id);
  const { ask, error, inPerson, toAsk, names, said, unreached, yours } = useAsk({ matter, acts, visit, say, today: at.today, me });
  const { name } = rowSaid(matter, at);
  const { tasks } = matter;
  const proved = first && !said;
  const late = tasks.slice(0, 2).map((t) => ({ words: t.owners[0] ? all.lateOf(t.owners[0].name, t.daysLate) : slipLateness(locale, t.daysLate) }));
  const notes: RowNote[] = said ? [{ words: all.askedOf(tasks.length) }] : proved ? [] : [...late, ...(tasks.length > late.length ? [{ words: all.moreOf(tasks.length - late.length) }] : [])];
  const task = yours[0] ?? tasks[0]!;
  return (
    <Laid
      row={row}
      name={name}
      notes={<Notes of={notes} />}
      acts={
        said ? (
          <Done words={said} landing={matter.key} />
        ) : toAsk.length ? (
          <Does orange={first} onPress={() => void ask()} landing={matter.key} said={all.aboutOf(say.askFor(names), name)}>
            {say.askFor(names)}
          </Does>
        ) : (
          <Does orange={first && yours.length > 0} {...opens.task(task.taskId)}>
            {yours.length ? say.ask.yours : say.openTasks(1)}
          </Does>
        )
      }
      under={
        <>
          {unreached ? (
            <Acts>
              <Words as="note">{say.noAccount(unreached)}</Words>
              <Act small onPress={() => void inPerson()}>
                {say.ask.inPerson}
              </Act>
            </Acts>
          ) : null}
          {error ? <NotSaved error={error} /> : null}
        </>
      }
    >
      {proved ? (
        <View role="list" style={{ marginTop: 10, gap: layout === 'phone' ? 14 : 10 }}>
          {tasks.slice(0, PROVED).map((t) => (
            <Proof key={t.taskId} task={t} me={me} />
          ))}
          {tasks.length > PROVED ? (
            <Words as="note" tone="mute">
              {all.moreOf(tasks.length - PROVED)}
            </Words>
          ) : null}
        </View>
      ) : null}
    </Laid>
  );
}

/** Who has a late task, a red tick for each day of it, and the words for both. */
function Proof({ task, me }: { task: MatterTask; me: string }) {
  const { layout, locale } = useLook();
  const { wide } = usePage();
  const phone = layout === 'phone';
  const who = task.owners[0];
  const ticks = <Tick days={task.daysLate} tone="late" pitch={phone ? 4 : 5} />;
  const late = (
    <Words as="note" weight="600" tone="lateInk" piece>
      {slipLateness(locale, task.daysLate)}
    </Words>
  );
  const name = (
    <Words as="note" tone="mute" record style={{ flexShrink: 1 }}>
      {task.name}
    </Words>
  );
  return (
    <View role="listitem" aria-label={[who?.name, task.name, slipLateness(locale, task.daysLate)].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Face {...faceOf(who, me)} size="small" />
      {wide && !phone ? (
        <>
          {ticks}
          {late}
          {name}
        </>
      ) : (
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {name}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }}>
            {ticks}
            {late}
          </View>
        </View>
      )}
    </View>
  );
}
