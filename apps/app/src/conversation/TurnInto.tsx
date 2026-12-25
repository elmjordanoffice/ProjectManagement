import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { addCalendarDays, uuidv7, type RecordKind } from '@almodeer/domain';
import { addButton, saidLaterLine } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm, type Form } from '../drafts/useDraft';
import { Act, Answers, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField, useLook, useTell, Words } from '../kit';
import { toChoose } from '../lib/toChoose';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useCalendar, usePlan } from '../plan/data';
import { useSession } from '../state/session';
import { useSpots } from '../task/spots';
import { sideOf } from '../task/view';
import type { Prefill } from './data';
import { ByWhen, ByWhom, type Seat } from './Giving';
import { useSaving } from './saving';
import { Quoted, RecordLine } from './Saying';
import { useTalk } from './talk';
import { begunFrom, forgetMessage, readsOtherwise, type Turning } from './turned';
import { daysOffered, draftOf, OWNED, shownOf, type Typed } from './turning';

/** How far ahead a promise can be due. */
const FAR = 1500;
/** Told that it is on record, or that a card waits: "This is another one" saves it all the same. */
const ANOTHER = new Set(['alreadyRecorded', 'cardWaits', 'alreadyProposed']);

/** "Turn into…": a message, or a card that waits on one, filled in as far as its words go, and saved with one press. */
export function TurnInto({ from, first, onClose }: { from: { messageId: string } | { proposalId: string }; /** The kind it opens as. */ first: RecordKind; onClose: () => void }) {
  const { w, projectId, acts, held } = useTalk();
  const { locale } = useLook();
  const { projectRole } = useSession();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const tell = useTell();
  const { spot, goTo } = useSpots();
  const [kind, setKind] = useState<RecordKind>(first);
  // What was set for one kind is there again when it is chosen again.
  const form = useForm<Turning>('fromMessage', `${'messageId' in from ? from.messageId : from.proposalId} ${kind}`, {});
  const mine = form.written;
  const read = useQuery(trpc.conversationRecords.prefill.queryOptions({ projectId, ...from, kind }, { gcTime: 0, refetchOnWindowFocus: false }));
  // Removed meanwhile, nothing is recorded from it, and nothing of it stays here.
  const removed = errorCode(read.error) === 'messageRemoved';
  const about = 'messageId' in from ? from.messageId : mine.about;
  useEffect(() => {
    if (removed && about) forgetMessage(about);
  }, [removed, about]);
  const filled = removed ? undefined : read.data;
  const type = (next: Typed) => form.change((was) => ({ ...was, ...next, ...(filled && begunFrom(was, filled)) }));
  const { busy, refused, save: saving, forget } = useSaving();
  // One press sent again, because its answer was lost, is the same press: the server gives back what it made.
  const pressed = useRef({ of: '', id: '' });
  const press = (what: unknown) => {
    const of = JSON.stringify(what);
    if (pressed.current.of !== of) pressed.current = { of, id: uuidv7() };
    return pressed.current.id;
  };
  const ready = filled && draftOf(filled, mine, projectRole === 'manager');

  const save = async (doing: (again: boolean) => Promise<void>, again = false) => {
    const saved = await saving(
      () => doing(again),
      (code) => {
        // The words changed while this was open: it is filled in from what they are now.
        if (code === 'messageChanged' || code === 'messageRemoved') void read.refetch();
        if (code && ANOTHER.has(code) && !again) return { another: () => void save(doing, true) };
      },
    );
    if (!saved) return;
    form.letGo();
    onClose();
  };
  const go = () => {
    if (!filled || !ready?.draft) return;
    const { draft } = ready;
    const { mark, proposal, message } = filled;
    // A card that waits on the message is settled by its own id. Said to be another one, it is the message that is recorded.
    const about = (again: boolean) => (proposal && proposal.kind === kind && !again ? { proposalId: proposal.id } : 'proposalId' in from && !again ? from : { messageId: message.id });
    void save(async (again) => {
      const pressId = press([kind, draft, mark, again]);
      if (filled.does === 'propose') {
        await client.conversationRecords.propose.mutate({ projectId, messageId: message.id, pressId, mark, again, draft });
        tell(w.records.done.proposed);
        await acts.reread();
        return;
      }
      await acts.settled(message.id, await client.conversationRecords.record.mutate({ projectId, ...about(again), pressId, mark, again, draft, language: locale }));
    });
  };
  const link = (alike: Prefill['alike'][number]) => {
    if (!filled || !alike.record.open) return;
    const { mark, message } = filled;
    const recordId = alike.record.id;
    void save(async (again) => {
      const pressId = press([recordId, mark, again]);
      await acts.settled(message.id, await client.conversationRecords.link.mutate({ projectId, ...from, pressId, mark, again, kind: alike.kind, recordId }));
    });
  };

  const inBacklog = filled?.place?.in === 'backlog';
  const due = filled ? shownOf(filled, mine).due : null;
  const { missing } = w.turn;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.turn.title}
      step={kind}
      foot={
        filled ? (
          <View style={{ gap: 10 }}>
            {refused ? <NotSaved error={refused.error} why={refused.why} /> : null}
            {refused?.another ? (
              <Act small onPress={refused.another}>
                {w.records.sheet.another}
              </Act>
            ) : null}
            <Go wide onPress={go} waiting={busy} notYet={ready?.missing ? missing[ready.missing] : null} missing={() => ready?.missing && goTo(ready.missing)}>
              {filled.does === 'propose' ? w.records.sheet.save.propose : addButton(locale, { kind, inBacklog, due: kind === 'commitment' || kind === 'task' ? due : null, today: held.today })}
            </Go>
            <Words as="small" tone="mute">
              {filled.does === 'propose' ? w.records.sheet.proposeHelp : w.under(inBacklog ? null : (filled.place?.phase ?? null))}
            </Words>
          </View>
        ) : null
      }
    >
      {filled ? (
        <Filled key={kind} filled={filled} kind={kind} onKind={(next) => {
            setKind(next);
            forget();
          }} typed={mine} back={form} type={type} spot={spot} onLink={link} />
      ) : read.isError ? (
        acts.refusal(read.error).why ? (
          <NotSaved why={acts.refusal(read.error).why} />
        ) : (
          <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
        )
      ) : (
        <Loading blocks={[{ kind: 'button' }, { kind: 'title' }, { kind: 'rows', count: 3 }]} />
      )}
    </Panel>
  );
}

function Filled({ filled, kind, onKind, typed, back, type, spot, onLink }: { filled: Prefill; kind: RecordKind; onKind: (kind: RecordKind) => void; typed: Typed; back: Form<Turning>; type: (next: Typed) => void; spot: ReturnType<typeof useSpots>['spot']; onLink: (alike: Prefill['alike'][number]) => void }) {
  const { locale } = useLook();
  const { w, held } = useTalk();
  const { projectRole } = useSession();
  const plan = usePlan().data;
  const calendar = useCalendar(plan);
  const { turn, records } = w;
  const shown = shownOf(filled, typed);
  const { speaker, message, saidLater, on } = filled;
  const seats = toChoose(useSeats(speaker ? [speaker.id] : [], ['client', 'vendor']), [shown.who]);
  const named = filled.date?.on ?? null;
  const days = useMemo(() => daysOffered(held.today, named, calendar), [held.today, named, calendar]);
  const last = addCalendarDays(held.today, FAR);
  const recorded = filled.alike.filter((a) => a.record.open);
  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 14 }}>
        <PickField label={turn.label} groups={[filled.kinds.map((id) => ({ id, words: w.kinds[id] }))]} chosen={kind} onChoose={onKind} />
        <Quoted by={[w.nameOf(speaker?.name ?? message.author), w.day(on)].join(w.comma)} words={message.words ?? message.files.map((f) => f.name).join(w.comma)} people={message.people} records={message.records} marked={shown.due === named ? filled.date?.words : null} />
        {saidLater && kind !== 'lesson' ? (
          <View>
            <Words as="small" tone="mute">
              {saidLaterLine(locale, saidLater.on)}
            </Words>
            <Quoted by={w.nameOf(saidLater.by?.name ?? null)} words={saidLater.words} people={saidLater.people} records={saidLater.records} />
          </View>
        ) : null}
      </View>
      {recorded.length ? (
        <View style={{ gap: 8 }}>
          <Words as="note" weight="600" heading={3}>
            {turn.inProject}
          </Words>
          {recorded.map((alike) => (
            <View key={alike.record.open ? alike.record.id : ''}>
              <RecordLine record={alike.record} />
              {filled.does === 'record' ? (
                <Act small onPress={() => onLink(alike)}>
                  {records.sheet.link}
                </Act>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {readsOtherwise(back.written, filled) ? (
        <Words as="note" weight="600">
          {turn.changedSince}
        </Words>
      ) : null}
      <Brought of={back} />
      <View ref={spot('what')}>
        <Field label={turn.what[kind]} kind="lines" value={shown.what} onChange={(what) => type({ what })} help={filled.needsTitle && typed.what === undefined ? records.sheet.asSaid : undefined} />
      </View>
      {kind === 'decision' ? (
        <>
          <Answers
            label={turn.made}
            answers={[
              { id: 'made', words: records.sheet.decided },
              { id: 'open', words: w.stands.open },
            ]}
            chosen={shown.decided ? 'made' : 'open'}
            onAnswer={(id) => type({ decided: id === 'made' })}
          />
          {shown.decided ? (
            <View ref={spot('why')} style={{ gap: 18 }}>
              <Field label={records.sheet.fields.chosen} kind="lines" value={shown.chosen} onChange={(chosen) => type({ chosen })} />
              <Field label={records.sheet.fields.reason} kind="lines" value={shown.reason} onChange={(reason) => type({ reason })} />
              {projectRole === 'manager' ? null : (
                <Words as="note" tone="mute">
                  {records.sheet.savedOpen}
                </Words>
              )}
            </View>
          ) : null}
        </>
      ) : null}
      {shown.dated && calendar ? (
        <View ref={spot('when')}>
          <ByWhen label={kind === 'decision' ? turn.decideBy : turn.when} value={shown.due} days={days} onChange={(due) => type({ due })} last={last} calendar={calendar} optional={kind !== 'commitment'} />
        </View>
      ) : null}
      {OWNED.has(kind) && seats.length ? (
        <View ref={spot('whom')}>
          <ByWhom label={turn.whom[kind as keyof typeof turn.whom]} people={seats} chosen={shown.who} onChoose={(who) => type({ who })} nobody={kind !== 'commitment'} />
        </View>
      ) : null}
    </View>
  );
}

/** The project's people as a panel offers them: those it is about first, then those who read the channel, then the rest. A side in `last` comes after the others. */
export function useSeats(about: readonly string[], last: readonly string[]): Seat[] {
  const { held } = useTalk();
  const plan = usePlan().data;
  return useMemo(() => {
    const readers = held.readers.flatMap((r) => (r.personId ? [r.personId] : []));
    const rank = (p: { id: string; partyKind: string }) => (about.includes(p.id) ? 0 : readers.includes(p.id) ? 1 : last.includes(p.partyKind) ? 3 : 2);
    return (plan?.people ?? [])
      .map((p) => ({ p, at: rank(p) }))
      .sort((a, b) => a.at - b.at)
      .map(({ p }) => ({ id: p.id, name: p.name, side: sideOf(p, held.me.personId), note: p.partyKind === 'internal' ? p.roleTitle : p.partyName, onProject: p.onProject }));
  }, [plan, held.readers, held.me.personId, about.join(), last.join()]);
}
