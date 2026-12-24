/**
 * A retrospective as a record (docs/delivery-and-agile.md section 10.3), of a sprint or of work in flow: what came of last
 * time's tries first, then three lists of notes, written one after another. A note carries no name for anyone but its author, who
 * sees "Yours" on it. A note of what to try becomes a task in the next sprint, and one of what held the team back or of what
 * to try a draft lesson. It is the team's own: never the sponsor's, the client's or a vendor's.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { RETRO_LISTS, type RetroList } from '@almodeer/domain';
import { interpolate } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Stone } from '../drawings/marks';
import { useInFrame } from '../kit/frame/FrameTop';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, BackTo, Choices, DayField, Facts, Field, Go, Loading, Menu, NotLoaded, NotSaved, NotShared, Panel, Second, Tool, useLanding } from '../kit/parts';
import { OnFoot } from '../kit/sheet/OnFoot';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useAgileNav } from '../shell/nav';
import { useSave, useSprintWords, type Save, type Work } from '../sprints/useWork';
import { ArrowRightIcon, DotsThreeIcon, LightbulbIcon, PencilSimpleIcon, TrashIcon } from '../ui/icons';
import { ritualsWhy, useProjectId, useRemoving, type RetroView } from './data';
import { useSprintNumber } from './Review';
import { TypedLine } from './TypedLine';

type Say = Work['w'];
type Note = RetroView['lists'][RetroList][number];
/** The longest a note may be. */
const MOST = 300;

/** What the lists read: a sprint's retrospective, or one of work in flow, whose notes become lessons and never a task, as no sprint holds one. */
export interface RetroPage {
  lists: Record<RetroList, readonly Note[]>;
  lastTries: RetroView['lastTries'];
  can: RetroView['can'];
  retrospective: RetroView['retrospective'];
  next?: RetroView['next'];
  people?: RetroView['people'];
}

/** Where the page stands: its name, and the way back from it. */
interface Place {
  name: string;
  back: { words: string; href: string };
}

export function RetroScreen() {
  usePlanLive();
  const { m, layout } = useLook();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const nav = useAgileNav();
  const number = useSprintNumber();
  const query = useQuery(trpc.retrospective.get.queryOptions({ projectId, number: number ?? 1 }, { enabled: !!projectId && number !== null, retry: false }));
  const view = query.data;
  const w = useSprintWords(view?.today ?? '');
  const sprint = w.sprint({ number: number ?? 1, name: view?.sprint.name ?? null });
  const name = interpolate(m.rituals.retro.title, { sprint });
  const back = { words: sprint, href: number ? `/run/sprint/${number}` : '/run/sprint' };
  useInFrame({ name, back, alone: true });
  const shared = !nav || !!nav.sprint;
  if (shared && view)
    return (
      <Retrospective
        view={view}
        w={w}
        name={name}
        back={back}
        day={view.sprint.endsOn}
        onDay={(heldOn) => client.retrospective.save.mutate({ projectId, sprintId: view.sprint.id, heldOn, version: view.retrospective?.version ?? null })}
        waits={view.sprint.offered ? null : w.fill(m.rituals.retro.notYet, { date: w.long(view.sprint.endsOn) })}
      />
    );
  return (
    <Workbench name={name} back={layout === 'phone' ? undefined : <BackTo {...back} />} flow>
      {!shared ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : query.isError || number === null ? (
        <NotLoaded error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />
      )}
    </Workbench>
  );
}

/** The page of one, whichever work it looks back on: what came of last time's tries, then the three lists. */
export function Retrospective({ view, w, name, back, day, onDay, waits = null }: Place & { view: RetroPage; w: Say; /** The day it is taken to be held, until one is given. */ day: string; onDay: (heldOn: string) => Promise<unknown>; /** Why it can't be recorded yet. */ waits?: string | null }) {
  const { m, layout, scale } = useLook();
  const { retro: r } = m.rituals;
  const { retrospective, lastTries, can } = view;
  const save = useSave(ritualsWhy);
  const [heldOn, setHeldOn] = useState(day);
  const [open, setOpen] = useState(false);
  const phone = layout === 'phone';
  const three = !phone && scale < (layout === 'desktop' ? 1.6 : 1.2);
  // Recording it is what starts it, so that notes can be added.
  const starts = can.record && !retrospective && !waits;
  const on = retrospective?.heldOn ?? heldOn;
  const go = starts ? (
    <Go wide={phone} waiting={save.busy} onPress={() => save.run(() => onDay(on), r.saved)}>
      {w.records.retrospective}
    </Go>
  ) : null;
  const failed = save.why && !open ? <NotSaved why={save.why} /> : null;
  // On a phone the button floats at the foot, so what became of the press stands over it.
  const below =
    phone && go ? (
      <View style={{ rowGap: 10 }}>
        {failed ? <OnFoot message>{failed}</OnFoot> : null}
        {go}
      </View>
    ) : undefined;
  const facts = retrospective ? [w.fill(w.ritual.on, { date: w.long(on) }), w.fill(w.ritual.by, { name: w.own(retrospective.recordedBy) })] : [waits ?? (starts ? w.fill(w.ritual.will, { date: w.long(on) }) : w.records.notYet)];
  return (
    <Workbench name={name} back={phone ? undefined : <BackTo {...back} />} end={phone ? undefined : go} foot={below} flow>
      <View style={{ gap: 30, paddingTop: phone ? 4 : 0 }}>
        <View testID="retro-held-on" style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
            <View style={{ flexShrink: 1 }}>
              <Facts of={facts} />
            </View>
            {can.record && !waits ? (
              <Act small={!phone} landing="day" onPress={() => setOpen(true)}>
                {w.records.day}
              </Act>
            ) : null}
          </View>
          {below ? null : failed}
        </View>
        <LastTries tries={lastTries} />
        {retrospective ? (
          <View style={{ gap: 14 }}>
            <View testID="retro-no-name">
              <Words as="note" tone="mute">
                {r.noName}
              </Words>
            </View>
            <View style={three ? { flexDirection: 'row', alignItems: 'flex-start', gap: 16 } : { gap: 16 }}>
              {RETRO_LISTS.map((list) => (
                <NoteList key={list} list={list} view={view} w={w} even={three} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      {open ? (
        <DayPanel
          from={on}
          w={w}
          save={save}
          onClose={() => setOpen(false)}
          onDay={(next) => {
            if (retrospective) return save.run(() => onDay(next), r.saved, () => setOpen(false));
            setHeldOn(next);
            setOpen(false);
          }}
        />
      ) : null}
    </Workbench>
  );
}

/** The day it was held, given again. */
function DayPanel({ from, w, save, onDay, onClose }: { from: string; w: Say; save: Save; onDay: (day: string) => void; onClose: () => void }) {
  const { m } = useLook();
  const [typed, setTyped] = useState(from);
  const day = parseDay(typed);
  return (
    <Panel
      open
      onClose={onClose}
      title={w.records.day}
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={day ? null : m.dates.rule.errors.anchorDate} onPress={() => day && onDay(day)}>
            {w.records.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <DayField label={m.agile.review.heldOn} value={typed} onChange={setTyped} />
      </View>
    </Panel>
  );
}

const TRIED = { done: 'done', not_done: 'open', not_made: 'none' } as const;

/** What was to be tried after the one before, and what came of each. */
function LastTries({ tries }: { tries: RetroPage['lastTries'] }) {
  const { c, m, layout, scale } = useLook();
  const { lastTries, tryStates } = m.agile.retro;
  const wide = layout !== 'phone' && scale < 1.5;
  return (
    <View testID="retro-last" style={{ gap: 6 }}>
      <Words weight="600" heading={2} balance={false}>
        {lastTries}
      </Words>
      {tries.length ? (
        <View role="list" aria-label={lastTries}>
          {tries.map((x) => (
            <View key={x.noteId} role="listitem" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingVertical: 14, borderTopWidth: 1, borderColor: c.hair }}>
              <Stone state={TRIED[x.state]} />
              <View style={wide ? { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 24 } : { flex: 1, minWidth: 0, gap: 2 }}>
                <Words as="name" weight="500" record="whole" balance={false} style={{ flexShrink: 1 }}>
                  {x.text}
                </Words>
                <Words as="note" weight={x.state === 'done' ? '600' : '400'} tone={x.state === 'done' ? 'ink' : 'mute'} piece>
                  {tryStates[x.state]}
                </Words>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Words tone="mute">{m.rituals.retro.noTries}</Words>
      )}
    </View>
  );
}

/** One of the three lists: its notes, and at its foot the next one to write. */
function NoteList({ list, view, w, even }: { list: RetroList; view: RetroPage; w: Say; /** The three stand side by side. */ even: boolean }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const { retro: r } = m.rituals;
  const name = m.agile.retro.lists[list];
  const notes = view.lists[list];
  return (
    <Ground of="quiet" testID={`retro-${list}`} style={[{ borderRadius: corners.card, padding: 16, gap: 10 }, even ? { flex: 1, minWidth: 0 } : null]}>
      <Words weight="600" heading={2} balance={false}>
        {name}
      </Words>
      {notes.length ? (
        <View role="list" aria-label={name} style={{ gap: 8 }}>
          {notes.map((note) => (
            <NoteCard key={note.id} note={note} view={view} w={w} />
          ))}
        </View>
      ) : view.can.add ? null : (
        <Words as="note" tone="mute">
          {r.emptyList}
        </Words>
      )}
      {view.can.add ? <TypedLine list={`retro ${view.retrospective!.id} ${list}`} label={interpolate(r.addTo, { list: name })} says={w.ritual.note} most={MOST} add={(text) => client.retrospective.addNote.mutate({ projectId, retrospectiveId: view.retrospective!.id, list, text })} /> : null}
    </Ground>
  );
}

function NoteCard({ note, view, w }: { note: Note; view: RetroPage; w: Say }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const land = useLanding();
  const save = useSave(ritualsWhy);
  const remove = useRemoving(save, 'retrospective');
  const { retro: r } = m.rituals;
  const { retro: words } = m.agile;
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState(note.text);
  const [task, setTask] = useState(false);
  const { became, becomes, yours } = note;
  const { next, can } = view;
  const at = { projectId, noteId: note.id };
  const place = `note:${note.id}`;
  const stop = () => {
    setWriting(false);
    land(place);
  };
  const keep = () => text.trim() && save.run(() => client.retrospective.editNote.mutate({ ...at, text: text.trim(), version: note.version }), undefined, stop);
  const converts = !became && can.convert;
  const ways = [
    [
      ...(converts && next && becomes.includes('task') ? [{ words: w.of(r.taskTitle, next), icon: ArrowRightIcon, directional: true, onPress: () => setTask(true) }] : []),
      ...(converts && becomes.includes('lesson') ? [{ words: words.makeLesson, icon: LightbulbIcon, onPress: () => save.run(() => client.retrospective.toLesson.mutate(at), r.madeLesson) }] : []),
    ],
    yours && !became
      ? [
          { words: r.edit, icon: PencilSimpleIcon, onPress: () => setWriting(true) },
          { words: r.remove, icon: TrashIcon, onPress: () => remove(note.id, () => client.retrospective.removeNote.mutate(at), () => client.retrospective.putBackNote.mutate(at)) },
        ]
      : [],
  ].filter((group) => group.length);
  const under: ReactNode[] = [];
  if (yours)
    under.push(
      <Words key="yours" as="small" weight="600" piece>
        {words.yours}
      </Words>,
    );
  if (became)
    under.push(
      <Words key="became" as="small" tone="mute" piece>
        {became.kind === 'lesson' ? r.becameLesson : w.of(r.becameTask, { number: became.sprint ?? 0, name: null })}
      </Words>,
    );
  return (
    <Ground of="paper" role="listitem" style={{ borderRadius: corners.field, paddingVertical: 10, paddingStart: 14, paddingEnd: ways.length && !writing ? 2 : 14, gap: 8 }}>
      {writing ? (
        <View style={{ gap: 10 }}>
          <Field label={r.edit} unlabelled kind="lines" low value={text} onChange={(v) => setText(v.slice(0, MOST))} focused />
          <Acts>
            <Second waiting={save.busy} onPress={keep}>
              {r.save}
            </Second>
            <Act
              small
              onPress={() => {
                setText(note.text);
                stop();
              }}
            >
              {w.cancel}
            </Act>
          </Acts>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 4, paddingVertical: 2 }}>
            <Words record="whole" weight="400" balance={false}>
              {note.text}
            </Words>
            {under.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, rowGap: 2 }}>{under}</View> : null}
          </View>
          {ways.length ? <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} landing={place} label={w.named(w.backlog.row.more, note.text)} {...way} />} groups={ways} /> : null}
        </View>
      )}
      {save.why ? <NotSaved why={save.why} /> : null}
      {task ? <TaskPanel note={note} view={view} w={w} onClose={() => setTask(false)} /> : null}
    </Ground>
  );
}

/** A note becomes a task in the next sprint, with who will do it. */
function TaskPanel({ note, view, w, onClose }: { note: Note; view: RetroPage; w: Say; onClose: () => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { retro: r } = m.rituals;
  const next = view.next!;
  const [owner, setOwner] = useState('none');
  const title = w.of(r.taskTitle, next);
  return (
    <Panel
      open
      onClose={onClose}
      title={title}
      sub={
        <Words as="note" record="whole" balance={false}>
          {note.text}
        </Words>
      }
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} onPress={() => save.run(() => client.retrospective.toTask.mutate({ projectId, noteId: note.id, sprintId: next.id, ownerId: owner === 'none' ? null : owner }), w.of(r.madeTask, next), onClose)}>
            {title}
          </Go>
        </>
      }
    >
      <View style={{ gap: 14 }}>
        <Choices label={r.owner} choices={[{ id: 'none', words: r.noOwner }, ...(view.people ?? []).map((p) => ({ id: p.id, words: w.own(p.name) }))]} chosen={owner} onChoose={setOwner} />
      </View>
    </Panel>
  );
}
