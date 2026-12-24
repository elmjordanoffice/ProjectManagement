/**
 * A sprint's review as a record (docs/delivery-and-agile.md section 10.2), from the sprint's last day: what was done with
 * the product owner's answer to each item, what was said of it and what each line became, and the record itself: when it was
 * held, who took part and what comes next. The team lead and the managers write it; the product owner answers each done
 * item; a manager writes down the answer that a client's product owner gave in the room.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate, reviewSentenceText } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useInFrame } from '../kit/frame/FrameTop';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, BackTo, Choices, DayField, Drop, Field, Go, Loading, Menu, NotLoaded, NotSaved, NotShared, Panel, Second, Tool } from '../kit/parts';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useAgileNav } from '../shell/nav';
import { Strip } from '../sprints/Bricks';
import { Section } from '../sprints/ItemPanel';
import { SizeRow } from '../sprints/pieces';
import { useSave, useSprintWords, type Work } from '../sprints/useWork';
import { Group, Pill } from '../tasks/FilterTools';
import { LEVEL } from '../tasks/pieces';
import { ArrowRightIcon, DotsThreeIcon, FileTextIcon, TrashIcon } from '../ui/icons';
import { ritualsWhy, useProjectId, type ReviewView } from './data';
import { TypedLine } from './TypedLine';

interface Page {
  view: ReviewView;
  w: Work['w'];
}

/** The number in the address, or null when it is not a sprint's number. */
export function useSprintNumber(): number | null {
  const params = useLocalSearchParams<{ number?: string }>();
  const n = Number(params.number);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** What may be written in the record. */
const MOST = { next: 280, reason: 500, note: 500, feedback: 500 };

export function ReviewScreen() {
  usePlanLive();
  const { m, layout } = useLook();
  const trpc = useTRPC();
  const projectId = useProjectId();
  const nav = useAgileNav();
  const number = useSprintNumber();
  const query = useQuery(trpc.sprintReview.get.queryOptions({ projectId, number: number ?? 1 }, { enabled: !!projectId && number !== null, retry: false }));
  const view = query.data;
  const w = useSprintWords(view?.today ?? '');
  const sprint = w.sprint({ number: number ?? 1, name: view?.sprint.name ?? null });
  const name = interpolate(m.rituals.review.title, { sprint });
  const back = { words: sprint, href: number ? `/run/sprint/${number}` : '/run/sprint' };
  useInFrame({ name, back });
  return (
    <Workbench name={name} back={layout === 'phone' ? undefined : <BackTo {...back} />} flow>
      {nav && !nav.sprint ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : view ? (
        <Opened view={view} w={w} />
      ) : query.isError || number === null ? (
        <NotLoaded error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'button' }, { kind: 'rows', count: 4 }]} />
      )}
    </Workbench>
  );
}

function Opened(page: Page) {
  const { view, w } = page;
  const { locale, m, layout, scale } = useLook();
  const { figures, unit, done, review, feedback, can } = view;
  const { review: r } = m.rituals;
  const beside = layout === 'desktop' && scale < 1.6;
  // The whole of what the sprint held, in the unit it is counted in: what was done item by item, then the rest of it.
  const strip = useMemo(() => {
    const items = done.map((i) => ({ points: (i.estimateTenths ?? 0) / 10, done: true }));
    const rest = figures.scope - figures.done;
    if (unit === 'points') return rest > 0 ? [...items, { points: rest, done: false }] : items;
    return [...Array.from({ length: figures.done }, () => ({ points: 1, done: true })), ...Array.from({ length: Math.max(0, rest) }, () => ({ points: 1, done: false }))];
  }, [done, figures, unit]);
  const record = <Record key={review?.version ?? 'new'} {...page} />;
  return (
    <View style={{ gap: beside ? 30 : 34, paddingTop: 10 }}>
      <View style={{ gap: 10 }}>
        <View testID="review-sentence">
          <Words as="title" heading={2} balance={false}>
            {reviewSentenceText(locale, { ...figures, unit })}
          </Words>
        </View>
        {strip.length ? <Strip items={strip} points={unit === 'points'} /> : null}
      </View>
      <View style={beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 56 } : { gap: 34 }}>
        <View style={[{ gap: 34 }, beside ? { flex: 1, minWidth: 0 } : null]}>
          <Part title={m.agile.review.whatWasDone}>
            {done.length ? (
              <View role="list" aria-label={m.agile.review.answers}>
                {done.map((item) => (
                  <DoneRow key={item.id} {...page} item={item} />
                ))}
              </View>
            ) : (
              <Words tone="mute">{r.nothingDone}</Words>
            )}
          </Part>
          {review ? (
            <Part title={m.agile.review.feedback}>
              {feedback.length ? (
                <View role="list" aria-label={m.agile.review.feedback}>
                  {feedback.map((line) => (
                    <FeedbackRow key={line.id} {...page} line={line} />
                  ))}
                </View>
              ) : (
                <Words tone="mute">{r.nothingYet}</Words>
              )}
              {can.record ? <AddFeedback {...page} reviewId={review.id} /> : null}
            </Part>
          ) : null}
        </View>
        <View style={beside ? { width: 356 } : null}>
          {review || view.sprint.offered ? record : <Words tone="mute">{w.fill(r.notYet, { date: w.long(view.sprint.endsOn) })}</Words>}
        </View>
      </View>
    </View>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Words weight="600" heading={2} balance={false}>
        {title}
      </Words>
      {children}
    </View>
  );
}

type DoneItem = ReviewView['done'][number];

/** The product owner's answer to one done item, in words. */
function answerOf({ view, w }: Page, { answer: a }: DoneItem, r: ReturnType<typeof useLook>['m']['rituals']['review']['answer']): string {
  if (!a) return r.waiting;
  const told = a.evidence !== 'in_app' && a.recordedBy && view.productOwner ? { name: w.own(view.productOwner.name), recorder: w.own(a.recordedBy) } : null;
  const reason = a.reason ?? '';
  if (a.outcome === 'accepted') return told ? w.fill(r.recordedBy, told) : r.accepted;
  return told ? w.fill(r.returnedBy, { ...told, reason }) : w.fill(r.returned, { reason });
}

function DoneRow({ item, ...page }: Page & { item: DoneItem }) {
  const { view, w } = page;
  const { c, m, layout, scale } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const [open, setOpen] = useState<'return' | 'record' | null>(null);
  const { can, productOwner } = view;
  const { accept, return: giveBack } = m.agile.review;
  const answerable = item.open && item.answer?.outcome !== 'accepted';
  const wide = layout !== 'phone' && scale < 1.5;
  const points = item.estimateTenths === null ? null : item.estimateTenths / 10;
  return (
    <View role="listitem" style={[LEVEL, { borderTopWidth: 1, borderColor: c.hair, paddingVertical: 12, gap: 6 }]}>
      <View style={wide ? { flexDirection: 'row', alignItems: 'center', gap: 20 } : { gap: 4 }}>
        <View style={wide ? { width: 172 } : null}>
          <SizeRow w={w} kept={false} item={{ estimate: points, status: 'done', kind: 'story', carriedFrom: null, addedOn: null }} />
        </View>
        <Words weight="500" record="whole" heading={3} style={wide ? { flex: 1, minWidth: 0 } : null}>
          {item.name}
        </Words>
      </View>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 6 }, wide ? { paddingStart: 192 } : null]}>
        <Words as="note" tone={item.answer?.outcome === 'returned' ? 'ink' : 'mute'} weight={item.answer?.outcome === 'returned' ? '600' : '400'} record="whole" style={{ flexShrink: 1 }}>
          {answerOf(page, item, m.rituals.review.answer)}
        </Words>
        {answerable && can.answer ? (
          <Acts>
            <Second waiting={save.busy} said={`${accept}: ${item.name}`} onPress={() => save.run(() => client.sprintReview.answer.mutate({ projectId, taskId: item.id, outcome: 'accepted', reason: null }), m.rituals.today.accepted)}>
              {accept}
            </Second>
            <Act small={wide} said={`${giveBack}: ${item.name}`} onPress={() => setOpen('return')}>
              {giveBack}
            </Act>
          </Acts>
        ) : null}
        {answerable && can.recordAnswer && productOwner ? (
          <Act small={wide} said={`${w.first(w.waiting.record, productOwner.name)}: ${item.name}`} onPress={() => setOpen('record')}>
            {w.first(w.waiting.record, productOwner.name)}
          </Act>
        ) : null}
      </View>
      {save.why ? <NotSaved why={save.why} /> : null}
      {open ? <AnswerPanel {...page} item={item} how={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** Returned with a reason, or what a client's product owner answered, with how it was given. */
function AnswerPanel({ view, w, item, how, onClose }: Page & { item: DoneItem; how: 'return' | 'record'; onClose: () => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { review: words } = m.agile;
  const { review: r, today } = m.rituals;
  const [outcome, setOutcome] = useState<'accepted' | 'returned'>(how === 'return' ? 'returned' : 'accepted');
  const [evidence, setEvidence] = useState<'said_in_review' | 'email' | 'letter'>('said_in_review');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const returned = outcome === 'returned';
  const send = () =>
    save.run(
      () =>
        how === 'return'
          ? client.sprintReview.answer.mutate({ projectId, taskId: item.id, outcome: 'returned', reason: reason.trim() })
          : client.sprintReview.recordAnswer.mutate({ projectId, taskId: item.id, outcome, reason: returned ? reason.trim() : null, evidence, note: note.trim() || null, reviewId: view.review?.id ?? null }),
      returned ? today.returned : today.accepted,
      onClose,
    );
  return (
    <Panel
      open
      onClose={onClose}
      title={how === 'return' ? w.waiting.returnIt : w.fill(r.recordTitle, { name: w.own(view.productOwner?.name ?? '') })}
      sub={
        <Words as="note" weight="600" record="whole">
          {item.name}
        </Words>
      }
      foot={
        <Go wide waiting={save.busy} notYet={returned && !reason.trim() ? r.returnReason : null} onPress={send}>
          {how === 'return' ? w.waiting.returnIt : w.records.save}
        </Go>
      }
    >
      <View style={{ gap: 18 }}>
        {how === 'record' ? (
          <>
            <Choices
              label={r.outcome}
              choices={[
                { id: 'accepted', words: words.accept },
                { id: 'returned', words: words.return },
              ]}
              chosen={outcome}
              onChoose={setOutcome}
            />
            <Choices label={r.evidence} choices={(['said_in_review', 'email', 'letter'] as const).map((id) => ({ id, words: words.evidence[id] }))} chosen={evidence} onChoose={setEvidence} />
          </>
        ) : null}
        {returned ? <Field label={r.returnReason} kind="lines" value={reason} onChange={(v) => setReason(v.slice(0, MOST.reason))} focused={how === 'return'} /> : null}
        {how === 'record' ? <Field label={r.note} value={note} onChange={(v) => setNote(v.slice(0, MOST.note))} /> : null}
        {save.why ? <NotSaved why={save.why} /> : null}
      </View>
    </Panel>
  );
}

function FeedbackRow({ view, w, line }: Page & { line: ReviewView['feedback'][number] }) {
  const { c, m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { review: words } = m.agile;
  const { review: r, retro } = m.rituals;
  const from = view.people.find((p) => p.id === line.from);
  const at = { projectId, feedbackId: line.id };
  const { can, parties } = view;
  const ways = [
    [
      ...(can.toBacklog ? [{ words: words.toBacklog, icon: ArrowRightIcon, directional: true, onPress: () => save.run(() => client.sprintReview.feedbackToBacklog.mutate(at), r.madeItem) }] : []),
      ...(can.toRequest ? parties.map((party) => ({ words: w.fill(words.requestFrom, { party: w.own(party.name) }), icon: FileTextIcon, onPress: () => save.run(() => client.sprintReview.feedbackToRequest.mutate({ ...at, partyId: party.id }), r.madeRequest) })) : []),
    ],
    can.toBacklog ? [{ words: retro.remove, icon: TrashIcon, onPress: () => save.run(() => client.sprintReview.removeFeedback.mutate(at), retro.removed) }] : [],
  ].filter((group) => group.length);
  return (
    <View role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair, paddingVertical: 10, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2, paddingVertical: 4 }}>
          <Words record="whole" balance={false}>
            {line.line}
          </Words>
          <Words as="note" tone="mute">
            {`${from ? w.own(from.name) : r.noOne} · ${r.became[line.became]}`}
          </Words>
        </View>
        {line.became === 'noted' && ways.length ? <Menu label={words.feedback} button={(way) => <Tool icon={DotsThreeIcon} label={w.named(w.backlog.row.more, line.line)} {...way} />} groups={ways} /> : null}
      </View>
      {save.why ? <NotSaved why={save.why} /> : null}
    </View>
  );
}

/** What is said in the room, line by line, each from somebody or from no one named. */
function AddFeedback({ view, w, reviewId }: Page & { reviewId: string }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const { review: r } = m.rituals;
  const [from, setFrom] = useState<string | null>(null);
  const person = view.people.find((p) => p.id === from);
  return (
    <View style={{ marginTop: 10, maxWidth: 640 }}>
      <TypedLine
        label={r.addFeedback}
        most={MOST.feedback}
        add={(line) => client.sprintReview.addFeedback.mutate({ projectId, reviewId, line, fromPersonId: from })}
        end={
          <Menu
            label={r.from}
            button={(way) => (
              <Drop label={r.from} {...way}>
                {person ? w.own(person.name) : r.noOne}
              </Drop>
            )}
            groups={[[{ words: r.noOne, on: from === null, onPress: () => setFrom(null) }], view.people.map((p) => ({ words: w.own(p.name), on: from === p.id, onPress: () => setFrom(p.id) }))]}
          />
        }
      />
    </View>
  );
}

/** The record's own fields: written by those who keep it and saved together, read by the rest. */
function Record({ view, w }: Page) {
  const { m, layout } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { review: words } = m.agile;
  const { review: r } = m.rituals;
  const { review, sprint, can } = view;
  const kept = { heldOn: review?.heldOn ?? sprint.endsOn, people: review?.people ?? [], next: review?.nextLine ?? '' };
  const [now, setNow] = useState(kept);
  const [choosing, setChoosing] = useState(false);
  const names = view.people.filter((p) => now.people.includes(p.id)).map((p) => p.name);
  const took = names.length ? w.names(names) : r.noPeople;
  if (!can.record)
    return (
      <Box>
        {review ? (
          <>
            <Words as="note" tone="mute">
              {w.fill(w.records.held, { date: w.long(review.heldOn), name: w.own(review.recordedBy) })}
            </Words>
            <Section title={words.tookPart}>
              <Words tone={names.length ? 'ink' : 'mute'}>{took}</Words>
            </Section>
            {review.nextLine ? (
              <Section title={words.next}>
                <Words record="whole" balance={false}>
                  {review.nextLine}
                </Words>
              </Section>
            ) : null}
          </>
        ) : (
          <Words tone="mute">{r.notRecorded}</Words>
        )}
      </Box>
    );
  const same = now.heldOn === kept.heldOn && now.next.trim() === kept.next && now.people.length === kept.people.length && now.people.every((id) => kept.people.includes(id));
  const parties = [...new Set(view.people.map((p) => p.party))];
  const flip = (id: string) => setNow({ ...now, people: now.people.includes(id) ? now.people.filter((x) => x !== id) : [...now.people, id] });
  return (
    <Box>
      {review ? (
        <Words as="note" tone="mute">
          {w.fill(r.readOnly, { name: w.own(review.recordedBy) })}
        </Words>
      ) : null}
      <DayField label={words.heldOn} value={now.heldOn} onChange={(heldOn) => setNow({ ...now, heldOn: heldOn ?? sprint.endsOn })} />
      <Section
        title={words.tookPart}
        end={
          <Act small={layout !== 'phone'} said={r.choosePeople} onPress={() => setChoosing(true)}>
            {w.item.change}
          </Act>
        }
      >
        <Words tone={names.length ? 'ink' : 'mute'}>{took}</Words>
      </Section>
      <Field label={words.next} kind="lines" placeholder={r.nextPlaceholder} value={now.next} onChange={(v) => setNow({ ...now, next: v.slice(0, MOST.next) })} />
      {save.why ? <NotSaved why={save.why} /> : null}
      {review && same ? null : (
        <Go wide={layout === 'phone'} waiting={save.busy} onPress={() => save.run(() => client.sprintReview.save.mutate({ projectId, sprintId: sprint.id, heldOn: now.heldOn, people: now.people, nextLine: now.next.trim() || null, version: review?.version ?? null }), r.saved)}>
          {r.record}
        </Go>
      )}
      {choosing ? (
        <Panel open onClose={() => setChoosing(false)} title={words.tookPart} foot={
            <Second wide onPress={() => setChoosing(false)}>
              {m.common.done}
            </Second>
          }>
          <View style={{ gap: 22 }}>
            {parties.map((party) => (
              <Group key={party} label={w.own(party)}>
                {view.people
                  .filter((p) => p.party === party)
                  .map((p) => (
                    <Pill key={p.id} words={p.name} on={now.people.includes(p.id)} onPress={() => flip(p.id)} />
                  ))}
              </Group>
            ))}
          </View>
        </Panel>
      ) : null}
    </Box>
  );
}

function Box({ children }: { children: ReactNode }) {
  return (
    <Ground of="quiet" style={{ borderRadius: corners.card, padding: 20, gap: 20 }}>
      {children}
    </Ground>
  );
}
