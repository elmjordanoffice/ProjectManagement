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
import { useRefreshSprints } from '../sprints/data';
import { WhichItems } from '../sprints/ItemRows';
import { Section } from '../sprints/ItemPanel';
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
      title={w.fill(r.recordTitle, { name: w.own(view.productOwner?.name ?? '') })}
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
export function useRecord({ view }: ReviewPage) {
  const { m } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const save = useSave(ritualsWhy);
  const refresh = useRefreshSprints();
  const { review, sprint } = view;
  const version = review?.version ?? null;
  const kept = { heldOn: review?.heldOn ?? sprint.endsOn, people: review?.people ?? [], next: review?.nextLine ?? '' };
  /** What is typed goes with the record it was typed over. Once somebody else's change has refused it, the next save is over theirs. */
  const [typed, setTyped] = useState<(typeof kept & { over: number | null | 'latest' }) | null>(null);
  const now = typed ?? kept;
  const day = parseDay(now.heldOn);
  const keep = (then?: () => void) =>
    save.run(
      async () => {
        try {
          await client.sprintReview.save.mutate({ projectId, sprintId: sprint.id, heldOn: day ?? kept.heldOn, people: now.people, nextLine: now.next.trim() || null, version: !typed || typed.over === 'latest' ? version : typed.over });
        } catch (error) {
          if (typed) setTyped({ ...typed, over: 'latest' });
          await refresh();
          throw error;
        }
      },
      m.rituals.review.saved,
      () => {
        setTyped(null);
        then?.();
      },
    );
  return { now, set: (next: Partial<typeof kept>) => setTyped({ over: version, ...now, ...next }), day: day ?? kept.heldOn, wrong: day === null, keep, save };
}

/** When it was held, who took part and what comes next: written by those who keep the record, read by the rest. */
export function DetailsPanel({ view, w, record, onClose }: ReviewPage & { record: ReturnType<typeof useRecord>; onClose: () => void }) {
  const { m } = useLook();
  const { review: words } = m.agile;
  const { review: r } = m.rituals;
  const { review, can, people } = view;
  const { now, set, wrong, keep, save } = record;
  if (!can.record)
    return (
      <Panel open onClose={onClose} title={w.ritual.details}>
        <Rows label={w.ritual.details}>
          <Row plain name={<>{words.heldOn}</>} end={w.long(review!.heldOn)} />
          <Row plain name={<>{words.tookPart}</>} note={review!.people.length ? w.names(people.filter((p) => review!.people.includes(p.id)).map((p) => p.name)) : r.noPeople} />
        </Rows>
      </Panel>
    );
  const flip = (id: string) => set({ people: now.people.includes(id) ? now.people.filter((x) => x !== id) : [...now.people, id] });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.ritual.details}
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={wrong ? m.dates.rule.errors.anchorDate : null} onPress={() => keep(onClose)}>
            {review ? r.record : w.records.review}
          </Go>
        </>
      }
    >
      <View style={{ gap: 26 }}>
        <DayField label={words.heldOn} value={now.heldOn} onChange={(heldOn) => set({ heldOn })} />
        <Section title={words.tookPart}>
          <View style={{ gap: 18, paddingTop: 6 }}>
            {[...new Set(people.map((p) => p.party))].map((party) => (
              <Pills key={party} label={w.own(party)}>
                {people
                  .filter((p) => p.party === party)
                  .map((p) => (
                    <Pill key={p.id} words={p.name} on={now.people.includes(p.id)} onPress={() => flip(p.id)} />
                  ))}
              </Pills>
            ))}
          </View>
        </Section>
        <Field label={words.next} kind="lines" low placeholder={r.nextPlaceholder} value={now.next} onChange={(v) => set({ next: v.slice(0, MOST.next) })} />
      </View>
    </Panel>
  );
}
