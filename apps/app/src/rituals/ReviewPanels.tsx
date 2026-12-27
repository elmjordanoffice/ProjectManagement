/** What a review asks for in a panel: why an item is returned, what a client's product owner answered, and the record's own details. */
import { useState } from 'react';
import { View } from 'react-native';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { useLook } from '../kit/look';
import { Choices, DayField, Field, Go, NotSaved, Panel, Pill, Pills, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { parseDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { useWrittenOver } from '../registers/Stands';
import { useRefreshSprints } from '../sprints/data';
import { WhichItems } from '../sprints/ItemRows';
import { Section } from '../sprints/pieces';
import { useSave, type Work } from '../sprints/useWork';
import { ritualsWhy, useProjectId, type ReviewView } from './data';

export interface ReviewPage {
  view: ReviewView;
  w: Work['w'];
}
export type DoneItem = ReviewView['done'][number];

/** What may be written in the record. */
const MOST = { next: 280, reason: 500, note: 500 };
const EVIDENCE = ['said_in_review', 'email', 'letter'] as const;
const TOLD: { outcome: 'accepted' | 'returned'; evidence: (typeof EVIDENCE)[number]; reason: string; note: string } = { outcome: 'accepted', evidence: 'said_in_review', reason: '', note: '' };

/** Returned with a reason, by the product owner. */
export function ReturnPanel({ w, item, onClose }: ReviewPage & { item: DoneItem; onClose: () => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { returnReason } = m.rituals.review;
  const form = useForm('itemAnswer', `${item.id} returned`, { reason: '' });
  const { reason } = form.written;
  return (
    <Panel
      open
      onClose={onClose}
      title={w.waiting.returnIt}
      about={item.name}
      sub={
        <Words as="note" weight="600" record="whole">
          {item.name}
        </Words>
      }
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={reason.trim() ? null : returnReason} onPress={() => save.run(() => client.sprintReview.answer.mutate({ projectId, taskId: item.id, outcome: 'returned', reason: reason.trim() }).then(form.letGo), m.rituals.today.returned, onClose)}>
            {w.waiting.returnIt}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Brought of={form} />
        <Field label={returnReason} kind="lines" value={reason} onChange={(v) => form.set({ reason: v.slice(0, MOST.reason) })} focused />
      </View>
    </Panel>
  );
}

/** What a client's product owner answered in the room, by email or by letter, for as many items as it was said of. */
export function AnswersPanel({ view, w, items, phone, onClose }: ReviewPage & { items: readonly DoneItem[]; phone: boolean; onClose: () => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const refresh = useRefreshSprints();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { review: words } = m.agile;
  const { review: r } = m.rituals;
  const { ritual } = w;
  // One that was returned already has its answer, so it is taken in only when it is asked for.
  const [left, setLeft] = useState<ReadonlySet<string>>(() => new Set(items.length > 1 ? items.filter((i) => i.answer).map((i) => i.id) : []));
  const form = useForm('itemAnswer', `${view.sprint.id} told`, TOLD);
  const { outcome, evidence, reason, note } = form.written;
  const returned = outcome === 'returned';
  const taken = items.filter((i) => !left.has(i.id));
  const send = async () => {
    try {
      for (const { id } of taken) await client.sprintReview.recordAnswer.mutate({ projectId, taskId: id, outcome, reason: returned ? reason.trim() : null, evidence, note: note.trim() || null, reviewId: view.review?.id ?? null });
    } catch (error) {
      // Those before it are recorded, so they leave the list and only the rest are sent again.
      await refresh();
      throw error;
    }
    form.letGo();
  };
  return (
    <Panel
      open
      fills={phone}
      onClose={onClose}
      title={view.productOwner ? w.fill(r.recordTitle, { name: w.own(view.productOwner.name) }) : r.recordAlone}
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={!taken.length ? ritual.whichNeeded : returned && !reason.trim() ? r.returnReason : null} onPress={() => save.run(send, w.count(ritual.recorded, taken.length), onClose)}>
            {w.records.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} />
        <WhichItems items={items.map(({ id, name, estimateTenths: e }) => ({ id, name, estimate: e === null ? null : e / 10 }))} without={left} onWithout={setLeft} label={ritual.which} add={ritual.take} leave={ritual.leave} w={w} />
        <Choices
          label={r.outcome}
          choices={[
            { id: 'accepted', words: words.accept },
            { id: 'returned', words: words.return },
          ]}
          chosen={outcome}
          onChoose={(next) => form.set({ outcome: next })}
        />
        {returned ? <Field label={r.returnReason} kind="lines" value={reason} onChange={(v) => form.set({ reason: v.slice(0, MOST.reason) })} /> : null}
        <Choices label={r.evidence} choices={EVIDENCE.map((id) => ({ id, words: words.evidence[id] }))} chosen={evidence} onChoose={(next) => form.set({ evidence: next })} />
        <Field label={r.note} value={note} onChange={(v) => form.set({ note: v.slice(0, MOST.note) })} />
      </View>
    </Panel>
  );
}

/** The record as it stands while it is written: kept until it is saved, whether or not its panel is open. */
export function useRecord({ view, w }: ReviewPage) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const { review: words } = m.agile;
  const { review, sprint, people } = view;
  const now = { heldOn: review?.heldOn ?? sprint.endsOn, people: review?.people ?? [], next: review?.nextLine ?? '' };
  const record = useWrittenOver('reviewRecord', sprint.id, review?.version ?? 0, now, {
    heldOn: { label: words.heldOn, said: w.long(now.heldOn) },
    people: { label: words.tookPart, said: now.people.length ? w.names(people.filter((p) => now.people.includes(p.id)).map((p) => p.name)) : m.rituals.review.noPeople },
    next: { label: words.next, said: now.next || null },
  });
  const { draft, version, done, refused } = record;
  const day = parseDay(draft.heldOn);
  const keep = (then?: () => void) =>
    save.run(
      () => client.sprintReview.save.mutate({ projectId, sprintId: sprint.id, heldOn: day ?? now.heldOn, people: draft.people, nextLine: draft.next.trim() || null, version: version || null }),
      m.rituals.review.saved,
      () => (done(), then?.()),
      refused,
    );
  return { ...record, day: day ?? now.heldOn, wrong: day === null, keep, save };
}

/** When it was held, who took part and what comes next: written by those who keep the record, read by the rest. */
export function DetailsPanel({ view, w, record, onClose }: ReviewPage & { record: ReturnType<typeof useRecord>; onClose: () => void }) {
  const { m } = useLook();
  const { review: words } = m.agile;
  const { review: r } = m.rituals;
  const { review, can, people } = view;
  const { draft, set, under, help, why, clashes, wrong, keep, save } = record;
  if (!can.record)
    return (
      <Panel open onClose={onClose} title={w.ritual.details}>
        <Rows label={w.ritual.details}>
          <Row plain name={<>{words.heldOn}</>} end={w.long(review!.heldOn)} />
          <Row plain name={<>{words.tookPart}</>} note={review!.people.length ? w.names(people.filter((p) => review!.people.includes(p.id)).map((p) => p.name)) : r.noPeople} />
        </Rows>
      </Panel>
    );
  const flip = (id: string) => set(({ people: chosen }) => ({ people: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id] }));
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.ritual.details}
      foot={
        <>
          {save.why ? <NotSaved why={why ?? save.why} /> : null}
          <Go wide waiting={save.busy} notYet={wrong ? m.dates.rule.errors.anchorDate : null} onPress={() => keep(onClose)}>
            {review ? r.record : w.records.review}
          </Go>
        </>
      }
    >
      <View style={{ gap: 26 }}>
        <Brought of={record} changed={clashes.length > 0} />
        <View>
          <DayField label={words.heldOn} value={draft.heldOn} onChange={(heldOn) => set({ heldOn })} />
          {under('heldOn')}
        </View>
        <Section title={words.tookPart}>
          <View style={{ gap: 18, paddingTop: 6 }}>
            {[...new Set(people.map((p) => p.party))].map((party) => (
              <Pills key={party} label={w.own(party)}>
                {people
                  .filter((p) => p.party === party)
                  .map((p) => (
                    <Pill key={p.id} words={p.name} on={draft.people.includes(p.id)} onPress={() => flip(p.id)} />
                  ))}
              </Pills>
            ))}
            {under('people')}
          </View>
        </Section>
        <View>
          <Field label={words.next} kind="lines" low placeholder={r.nextPlaceholder} {...(help('next') ? { help: help('next')! } : {})} value={draft.next} onChange={(v) => set({ next: v.slice(0, MOST.next) })} />
          {under('next', true)}
        </View>
      </View>
    </Panel>
  );
}
