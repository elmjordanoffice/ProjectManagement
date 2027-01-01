/**
 * A sprint's review as a record (docs/delivery-and-agile.md section 10.2), from the sprint's last day: what was done takes
 * the page, each item with the product owner's answer as a mark, and what was said of it stands beside it with one line to
 * write in. When it was held, who took part and what comes next are its details. The team lead and the managers write it;
 * the product owner answers each done item; a manager writes down what a client's product owner answered in the room.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { corners, tileColours } from '@almodeer/tokens';
import { Stone } from '../drawings/marks';
import { useInFrame } from '../kit/frame/FrameTop';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, BackTo, Drop, Facts, Go, Loading, Menu, NotLoaded, NotSaved, NotShared, Second, Tool } from '../kit/parts';
import { OnFoot } from '../kit/sheet/OnFoot';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useAgileNav } from '../shell/nav';
import { Bricks } from '../sprints/Bricks';
import { useSave, useSprintWords } from '../sprints/useWork';
import { LEVEL } from '../tasks/pieces';
import { Icon } from '../ui/Icon';
import { ArrowRightIcon, ArrowUUpLeftIcon, CheckIcon, DotsThreeIcon, FileTextIcon, TrashIcon } from '../ui/icons';
import { useTurn } from '../state/goOn';
import { ritualsWhy, useProjectId, useRemoving, type ReviewView } from './data';
import { AnswersPanel, DetailsPanel, ReturnPanel, useRecord, type DoneItem, type ReviewPage } from './ReviewPanels';
import { TypedLine } from './TypedLine';

/** The number in the address, or null when it is not a sprint's number. */
export function useSprintNumber(): number | null {
  const params = useLocalSearchParams<{ number?: string }>();
  const n = Number(params.number);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** The longest a line of feedback may be. */
const MOST = 500;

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
  useInFrame({ name, back, alone: true });
  const shared = !nav || !!nav.sprint;
  const way = layout === 'phone' ? undefined : <BackTo {...back} />;
  if (shared && view) return <Opened view={view} w={w} name={name} back={way} />;
  return (
    <Workbench name={name} back={way} flow>
      {!shared ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : query.isError || number === null ? (
        <NotLoaded error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 5 }]} />
      )}
    </Workbench>
  );
}

/** From this window on, what was said stands beside what was done. */
const BESIDE = 1280;

function Opened({ name, back, ...page }: ReviewPage & { name: string; back: ReactNode }) {
  const { view, w } = page;
  const { m, layout, scale, window } = useLook();
  const { figures, unit, review, sprint, can } = view;
  const { review: r } = m.rituals;
  const record = useRecord(page);
  const [open, setOpen] = useState(false);
  const turn = useTurn(open, setOpen);
  const phone = layout === 'phone';
  const beside = window.width >= BESIDE && scale < 1.6;
  const starts = can.record && !review && sprint.offered;
  const go = starts ? (
    <Go wide={phone} waiting={record.save.busy} onPress={() => record.keep()}>
      {w.records.review}
    </Go>
  ) : null;
  const failed = record.save.why && !open ? <NotSaved why={record.save.why} /> : null;
  // On a phone the button floats at the foot, so what became of the press stands over it.
  const below =
    phone && go ? (
      <View style={{ rowGap: 10 }}>
        {failed ? <OnFoot message>{failed}</OnFoot> : null}
        {go}
      </View>
    ) : undefined;
  const stands = review
    ? [w.fill(w.ritual.on, { date: w.long(review.heldOn) }), review.people.length ? w.count(w.ritual.took, review.people.length) : null, w.fill(w.ritual.by, { name: w.own(review.recordedBy) })]
    : [!sprint.offered ? w.fill(r.notYet, { date: w.long(sprint.endsOn) }) : starts ? w.fill(w.ritual.will, { date: w.long(record.day) }) : r.notRecorded];
  const facts = [w.onTheWay(unit, figures.added), ...stands];
  const next = review?.nextLine ? (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
      <Words as="note" weight="600" piece>
        {m.agile.review.next}
      </Words>
      <Words as="note" record="whole" balance={false} style={{ flexShrink: 1 }}>
        {review.nextLine}
      </Words>
    </View>
  ) : null;
  return (
    <Workbench name={name} count={figures.scope ? w.doneOf(w.tally, unit, figures.done, figures.scope) : undefined} back={back} end={phone ? undefined : go} foot={below} flow>
      <View style={{ gap: 30, paddingTop: phone ? 4 : 0 }}>
        <View testID="review-held" style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
            <View style={{ flexShrink: 1 }}>
              <Facts of={facts} />
            </View>
            {review || starts ? (
              <Act small={!phone} landing="details" onPress={() => setOpen(true)}>
                {starts ? w.item.change : w.ritual.details}
              </Act>
            ) : null}
          </View>
          {phone ? null : next}
          {below ? null : failed}
        </View>
        <View style={beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 48 } : { gap: 34 }}>
          <View style={beside ? { flex: 1, minWidth: 0 } : null}>
            <Done {...page} />
            <NotDone {...page} />
          </View>
          {review || can.record ? (
            <View style={beside ? { width: 380 } : null}>
              <Feedback {...page} />
            </View>
          ) : null}
        </View>
        {phone ? next : null}
      </View>
      {open ? <DetailsPanel {...page} record={record} onClose={() => turn(false)} /> : null}
    </Workbench>
  );
}

type Answer = 'accepted' | 'returned' | 'waiting';
const answerOf = ({ answer }: DoneItem): Answer => answer?.outcome ?? 'waiting';
/** An item the product owner can still answer: one that waits, or one that was returned and is done again. */
const answerable = (item: DoneItem) => item.open && item.answer?.outcome !== 'accepted';
/** Who wrote the answer down, where the product owner didn't give it here. */
const toldTo = ({ answer }: DoneItem) => (answer && answer.evidence !== 'in_app' ? answer.recordedBy : null);

/** The product owner's answer, beside the item it is of. `said` where nothing beside it says it. */
function AnswerMark({ of, said }: { of: Answer; said?: string }) {
  const { appearance, firm, scale, c } = useLook();
  const size = 18 * Math.min(scale, 1.6);
  return (
    <View role={said ? 'img' : undefined} aria-label={said} aria-hidden={said ? undefined : true} style={{ width: size, alignItems: 'center' }}>
      {of === 'waiting' ? <Stone state="open" /> : <Icon icon={of === 'accepted' ? CheckIcon : ArrowUUpLeftIcon} weight="bold" directional={of === 'returned'} size={size} color={of === 'accepted' ? tileColours(appearance, 'plain', firm).agreedInk : c.ink} />}
    </View>
  );
}

/** What was done. The marks are told once, over the list; a row says only what is its own. */
function Done(page: ReviewPage) {
  const { view, w } = page;
  const { m, layout } = useLook();
  const [open, setOpen] = useState(false);
  const turn = useTurn(open, setOpen);
  const { review: words } = m.agile;
  const { review: r } = m.rituals;
  const { done, can, productOwner } = view;
  const { ritual } = w;
  const accepted = done.filter((i) => answerOf(i) === 'accepted');
  const waiting = done.filter((i) => answerOf(i) === 'waiting');
  const told = accepted[0] ? toldTo(accepted[0]) : null;
  const alike = accepted.every((i) => toldTo(i) === told);
  const owner = productOwner?.name;
  const marks: { of: Answer; words: string }[] = [
    ...(accepted.length ? [{ of: 'accepted' as const, words: !owner ? r.answer.accepted : alike && told ? w.fill(r.answer.recordedBy, { name: w.own(owner), recorder: w.own(told) }) : w.fill(ritual.accepted, { name: w.own(owner) }) }] : []),
    ...(waiting.length ? [{ of: 'waiting' as const, words: owner ? w.fill(ritual.waiting, { name: w.own(owner) }) : r.answer.waiting }] : []),
  ];
  const asks = can.recordAnswer && owner ? done.filter(answerable) : [];
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 18, rowGap: 6 }}>
          <Words weight="600" heading={2} balance={false}>
            {words.whatWasDone}
          </Words>
          {asks.length ? (
            <Second landing="answers" onPress={() => setOpen(true)}>
              {w.count(ritual.record, waiting.length || 1, { name: w.first('{name}', owner!) })}
            </Second>
          ) : null}
        </View>
        {marks.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 4 }}>
            {marks.map(({ of, words: said }) => (
              <View key={of} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                <AnswerMark of={of} />
                <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
                  {said}
                </Words>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {done.length ? (
        <View role="list" aria-label={words.answers}>
          {done.map((item) => (
            <DoneRow key={item.id} {...page} item={item} told={alike ? null : toldTo(item)} />
          ))}
        </View>
      ) : (
        <Words tone="mute">{r.nothingDone}</Words>
      )}
      {open && asks.length ? <AnswersPanel {...page} items={asks} phone={layout === 'phone'} onClose={() => turn(false)} /> : null}
    </View>
  );
}

/** What was in the sprint and wasn't done, each with where it went: the count over the page is of all of them. */
function NotDone({ view, w }: ReviewPage) {
  const { c } = useLook();
  if (!view.left.length) return null;
  return (
    <View style={{ marginTop: 28 }}>
      <Words weight="600" heading={2} balance={false} style={{ marginBottom: 6 }}>
        {w.one.open}
      </Words>
      <View role="list" aria-label={w.one.open}>
        {view.left.map((item) => (
          <View key={item.id} role="listitem" style={[LEVEL, { borderTopWidth: 1, borderColor: c.hair, paddingVertical: 12, gap: 2 }]}>
            <Words record="whole" weight="400" balance={false}>
              {item.name}
            </Words>
            <Facts of={[item.estimateTenths === null ? null : w.size('points', item.estimateTenths / 10), item.here ? null : item.to ? w.fill(w.ritual.movedTo, { sprint: w.sprint(item.to) }) : w.ritual.movedBack]} />
          </View>
        ))}
      </View>
    </View>
  );
}

function DoneRow({ item, told, ...page }: ReviewPage & { item: DoneItem; told: string | null }) {
  const { view, w } = page;
  const { c, m, layout, scale } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const [open, setOpen] = useState(false);
  const turn = useTurn(open, setOpen);
  const { accept, return: giveBack } = m.agile.review;
  const { answer } = m.rituals.review;
  const wide = layout !== 'phone' && scale < 1.5;
  const points = item.estimateTenths === null ? null : item.estimateTenths / 10;
  const of = answerOf(item);
  const size =
    points === null ? null : (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <Bricks points={points} done />
        <Words as="note" tone="mute" piece>
          {w.size('points', points)}
        </Words>
      </View>
    );
  return (
    <View role="listitem" style={[LEVEL, { borderTopWidth: 1, borderColor: c.hair, paddingVertical: layout === 'phone' ? 14 : 16, gap: 8 }]}>
      <View style={{ flexDirection: 'row', alignItems: wide ? 'center' : 'flex-start', gap: 14 }}>
        <View style={wide ? null : { paddingTop: 5 * scale }}>
          <AnswerMark of={of} said={of === 'waiting' ? answer.waiting : of === 'accepted' ? answer.accepted : giveBack} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Words as="name" weight="500" record="whole" heading={3} balance={false}>
            {item.name}
          </Words>
          {wide ? null : size}
          {of === 'returned' ? (
            <Words as="note" weight="500" record="whole" balance={false}>
              {w.fill(w.ritual.returned, { reason: item.answer?.reason ?? '' })}
            </Words>
          ) : null}
          {told ? (
            <Words as="note" tone="mute">
              {w.fill(w.ritual.told, { name: w.own(told) })}
            </Words>
          ) : null}
        </View>
        {wide ? size : null}
      </View>
      {answerable(item) && view.can.answer ? (
        <View style={{ paddingStart: 32 }}>
          <Acts>
            <Second waiting={save.busy} said={`${accept}: ${item.name}`} onPress={() => save.run(() => client.sprintReview.answer.mutate({ projectId, taskId: item.id, outcome: 'accepted', reason: null }), { words: m.rituals.today.accepted, back: ({ id }) => client.backlog.takeBackAcceptance.mutate({ projectId, id }) })}>
              {accept}
            </Second>
            <Act small={wide} said={`${giveBack}: ${item.name}`} onPress={() => setOpen(true)}>
              {giveBack}
            </Act>
          </Acts>
        </View>
      ) : null}
      {save.why ? <NotSaved why={save.why} /> : null}
      {open ? <ReturnPanel {...page} item={item} onClose={() => turn(false)} /> : null}
    </View>
  );
}

/** What was said in the room, and the line to write the next in. */
function Feedback(page: ReviewPage) {
  const { view, w } = page;
  const { m } = useLook();
  const { feedback, review, can } = view;
  const { feedback: name } = m.agile.review;
  return (
    <Ground of="quiet" testID="review-feedback" style={{ borderRadius: corners.card, paddingVertical: 18, paddingHorizontal: 20, gap: 8 }}>
      <Words weight="600" heading={2} balance={false}>
        {name}
      </Words>
      {feedback.length ? (
        <View role="list" aria-label={name}>
          {feedback.map((line, i) => (
            <FeedbackRow key={line.id} {...page} line={line} first={!i} />
          ))}
        </View>
      ) : review && !can.record ? (
        <Words tone="mute">{m.rituals.review.nothingYet}</Words>
      ) : null}
      {!can.record ? null : review ? (
        <AddFeedback {...page} reviewId={review.id} />
      ) : (
        <Words as="note" tone="mute">
          {w.ritual.later}
        </Words>
      )}
    </Ground>
  );
}

function FeedbackRow({ view, w, line, first }: ReviewPage & { line: ReviewView['feedback'][number]; first: boolean }) {
  const { c, m, locale } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const remove = useRemoving(save, 'sprintReview');
  const { review: words } = m.agile;
  const { review: r, retro } = m.rituals;
  const from = view.people.find((p) => p.id === line.from);
  const at = { projectId, feedbackId: line.id };
  const { can, parties } = view;
  const said = [from ? w.own(from.name) : null, line.became === 'noted' ? null : r.became[line.became]].filter((x) => x !== null);
  const ways = [
    [
      ...(can.toBacklog ? [{ words: words.toBacklog, icon: ArrowRightIcon, directional: true, onPress: () => save.run(() => client.sprintReview.feedbackToBacklog.mutate(at), r.madeItem) }] : []),
      ...(can.toRequest ? parties.map((party) => ({ words: w.fill(words.requestFrom, { party: w.own(party.name) }), icon: FileTextIcon, onPress: () => save.run(() => client.sprintReview.feedbackToRequest.mutate({ ...at, partyId: party.id, language: locale }), r.madeRequest) })) : []),
    ],
    can.toBacklog ? [{ words: retro.remove, icon: TrashIcon, onPress: () => remove(line.id, () => client.sprintReview.removeFeedback.mutate(at), () => client.sprintReview.putBackFeedback.mutate(at)) }] : [],
  ].filter((group) => group.length);
  return (
    <View role="listitem" style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 6, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2, paddingVertical: 6 }}>
          <Words record="whole" balance={false}>
            {line.line}
          </Words>
          {said.length ? <Facts of={said} /> : null}
        </View>
        {line.became === 'noted' && ways.length ? (
          <View style={{ marginEnd: -8 }}>
            <Menu label={words.feedback} button={(way) => <Tool icon={DotsThreeIcon} label={w.named(w.backlog.row.more, line.line)} {...way} />} groups={ways} />
          </View>
        ) : null}
      </View>
      {save.why ? <NotSaved why={save.why} /> : null}
    </View>
  );
}

/** What is said in the room, line by line, each from somebody or from no one named. */
function AddFeedback({ view, w, reviewId }: ReviewPage & { reviewId: string }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const { review: r } = m.rituals;
  const [from, setFrom] = useState<string | null>(null);
  const person = view.people.find((p) => p.id === from);
  return (
    <TypedLine
      list={`feedback ${reviewId}`}
      label={r.addFeedback}
      says={w.ritual.line}
      most={MOST}
      as={from}
      add={(line, by) => client.sprintReview.addFeedback.mutate({ projectId, reviewId, line, fromPersonId: by })}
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
  );
}
