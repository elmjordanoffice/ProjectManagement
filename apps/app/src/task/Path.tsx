import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import type { StoneState } from '@almodeer/charts';
import { calendarDaysBetween } from '@almodeer/domain';
import { isolate } from '@almodeer/i18n';
import { Stone } from '../drawings/marks';
import { Act, Acts, Go, Loading, NotLoaded, NotSaved, useLanding, useTell } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { useRefreshLiving, type ForTask } from '../living/data';
import { Unrequested } from '../living/outgoing/Unrequested';
import { amountWords } from '../living/words';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { Clause } from './clause';
import { Fills, reach } from './Fills';
import { HeldBy } from './Lead';
import { Block, Said } from './parts';
import { useTaskPage } from './useTask';
import { pastDates } from './view';

/** Why a step of the delivery couldn't be kept, where the server says it in words a person can use. */
export function useLivingWhy() {
  const { m } = useLook();
  return (error: unknown): { why?: string; error?: unknown } => {
    const code = errorCode(error);
    return code && code in m.contractErrors ? { why: m.contractErrors[code as keyof typeof m.contractErrors] } : { error };
  };
}

interface Step {
  id: 'delivered' | 'review' | 'accepted' | 'invoiced';
  name: string;
  state: StoneState;
  note?: ReactNode;
  end?: ReactNode;
}

const COLUMN = 20;
/** Where the line between two stones begins and ends, clear of both. */
const LINE = { top: 26, bottom: -1 };

/** The steps one under the other, a stone each, joined by a line that is ink as far as it has come. */
function Steps({ label, steps }: { label: string; steps: readonly Step[] }) {
  const { c, scale } = useLook();
  const { reaching } = useTaskPage();
  const at = steps.findIndex((s) => s.state !== 'done');
  // Where a line runs to and what comes of it, while its acceptance is seen (`reached.ts`).
  const met = reaching === 'accepted' ? steps.findIndex((s) => s.id === 'accepted') : null;
  const comes = (what: 'mark' | 'next', from: number) => (met !== null && from >= met ? reach(what) : null);
  return (
    <View role="list" aria-label={label} style={{ marginTop: 14 }}>
      {steps.map((step, i) => (
        <View key={step.id} role="listitem" style={{ flexDirection: 'row', gap: 12, paddingBottom: i < steps.length - 1 ? 16 : 0 }}>
          <View style={{ width: COLUMN * scale, alignItems: 'center', paddingTop: 7 * scale }}>
            {i === met ? <Fills /> : <Stone state={step.state} />}
          </View>
          {i < steps.length - 1 ? (
            <View aria-hidden style={{ position: 'absolute', start: (COLUMN * scale) / 2 - 1, top: LINE.top * scale, bottom: LINE.bottom, width: 2, backgroundColor: c.planned }}>
              {step.state === 'done' ? <View {...(i + 1 === met ? reach('line') : comes('mark', i))} style={{ flex: 1, backgroundColor: c.ink, transformOrigin: 'top' }} /> : null}
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Words weight={i === at ? '600' : '500'}>{step.name}</Words>
              {step.note ? (
                <View {...comes('next', i + 1)}>
                  <Words as="note" tone="mute">
                    {step.note}
                  </Words>
                </View>
              ) : null}
            </View>
            {step.end}
          </View>
        </View>
      ))}
    </View>
  );
}

/** A milestone's way to its acceptance: delivered, in review, accepted, invoiced, each with where the contract says it, and the next thing to do. */
export function Path() {
  const { acceptance } = useTaskPage();
  if (!acceptance) return null;
  if (acceptance.data) return <Way data={acceptance.data} />;
  return acceptance.error ? <NotLoaded error={acceptance.error} onRetry={acceptance.retry} /> : <Loading blocks={[{ kind: 'rows', count: 4 }, { kind: 'button' }]} />;
}

function Way({ data }: { data: ForTask }) {
  const { m, locale } = useLook();
  const { w, c, task, today, close, saidAt, said, go, hush, reaching } = useTaskPage();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const why = useLivingWhy();
  const router = useRouter();
  const tell = useTell();
  const land = useLanding();
  const p = w.path;
  const d = data.delivery;
  const party = data.task.partyName ?? '';
  const dates = task.deadlines.map((x) => x.date);
  const [due] = dates;
  const rule = data.rules.find((r) => r.id === (d ? d.reviewRuleId : data.presetRuleId));
  const share = useMutation({ mutationFn: () => client.acceptance.share.mutate({ id: d!.id, version: d!.version }), meta: { saysWhy: true }, onSuccess: () => (tell(w.fill(p.asked, { party: w.record(party) })), refresh()) });
  // The first delivery goes whole; one made again gives way to the one before it. What goes, and so what is said of it, is kept from
  // the press: the page may be read again before the answer comes, and then shows no delivery, or the one before.
  const undo = useMutation({
    mutationFn: async ({ what, ...one }: { id: string; version: number; what: 'remove' | 'delivery' }): Promise<unknown> => (what === 'remove' ? client.acceptance.remove.mutate(one) : client.acceptance.takeBack.mutate({ ...one, what })),
    meta: { saysWhy: true },
    onSuccess: (_, { what }) => (hush(), tell(p.back[what].told), refresh()),
  });
  // What the last press failed with is over once the other one is pressed.
  const askThem = () => {
    if (undo.isError) undo.reset();
    share.mutate();
  };
  const takeBack = (of: { id: string; version: number }, what: 'remove' | 'delivery') => {
    if (share.isError) share.reset();
    undo.mutate({ id: of.id, version: of.version, what });
  };
  const [justGiven] = useState(() => new Set<string>());
  const given = d ? `${d.id} ${d.round}` : '';
  if (said?.tone === 'success' && saidAt === 'delivered' && d) justGiven.add(given);

  const source = task.deadlineSource ? (
    <>
      {' '}
      <Words as="small" weight="500" tone="mute">
        {isolate(task.deadlineSource)}
      </Words>
    </>
  ) : null;
  // Delivered, it waits for its party: the days after its date are said, and none of them in red (E168).
  const waiting = !!task.delivered;
  const accepted = d?.status === 'accepted' || d?.status === 'deemed';
  const roots = c?.heldUpBy.length ?? 0;

  const deliveredNote = () => {
    if (!d) return roots ? w.count(p.once, roots) : p.notYet;
    if (d.deliveredOn === today) return w.fill(p.today, { date: w.long(today) });
    return d.round > 1 ? w.fill(p.round, { round: w.number(d.round), date: w.long(d.deliveredOn) }) : w.fill(p.on, { date: w.long(d.deliveredOn) });
  };
  const reviewNote = () => {
    const clause = rule ? (
      <>
        {' '}
        <Clause clause={rule.clause} quotes={rule.quotes} />
      </>
    ) : null;
    const amount = rule?.offset ? amountWords(locale, m, rule.offset) : null;
    if (!d) return rule ? <>{amount}{clause}</> : p.notYet;
    if (d.status === 'defects' && d.defectsOn) return w.fill(p.changes, { date: w.long(d.defectsOn) });
    if (accepted) return rule ? <>{amount}{clause}</> : null;
    if (!rule || !d.reviewDue) return p.noRule;
    if (d.reviewState === 'ended') return <Words tone="ink">{w.fill(p.ended, { date: w.long(d.reviewDue) })}</Words>;
    return (
      <>
        {d.reviewState === 'ends_today' ? p.untilToday : w.fill(p.until, { date: w.long(d.reviewDue) })}
        {clause}
      </>
    );
  };
  const acceptedNote = () => {
    if (d?.status === 'deemed' && d.deemedOn) return w.fill(p.counted, { date: w.long(d.deemedOn) });
    if (d?.status === 'accepted' && d.acceptedOn) {
      const date = w.long(d.acceptedOn);
      return d.evidence === 'in_app' ? w.person(p.acceptedBy, d.answeredBy ?? '', { date }) : w.fill(p.acceptedWith, { date, evidence: d.evidence ? m.acceptance.evidenceKinds[d.evidence] : '' });
    }
    if (due === undefined) return null;
    const dueWords = w.due(dates);
    const by = d?.status === 'delivered' && d.reviewDue && d.reviewState !== 'ended' ? d.reviewDue : null;
    if (by)
      return by > due ? (
        <>
          <Words weight="600" tone={waiting ? 'ink' : 'lateInk'}>
            {w.fill(p.byAfter, { date: w.long(by), days: w.count(p.after, calendarDaysBetween(due, by)), due: w.long(due) })}
          </Words>
          {source}
        </>
      ) : (
        <>
          {w.fill(p.by, { date: w.long(by) })}
          {source}
        </>
      );
    const late = waiting ? null : pastDates(today, dates, w, true);
    return late ? (
      <>
        <Words weight="600" tone="lateInk">
          {late}
        </Words>
        {`${w.comma}${w.fill(p.due, { date: dueWords })}`}
        {source}
      </>
    ) : (
      <>
        {w.fill(p.dueStart, { date: dueWords })}
        {source}
      </>
    );
  };
  const term = d?.instalment ? data.paymentTerms.find((x) => x.fact.id === d.instalment!.fact.id) : null;
  const invoicedNote = () => {
    if (!d) return data.paymentTerms.length ? p.notYet : p.noPayment;
    if (!d.instalment) return p.noPayment;
    const request = d.request ?? (typeof d.unrequested?.cancelled === 'number' ? { sequence: d.unrequested.cancelled, status: 'cancelled' } : null);
    return (
      <>
        {isolate(d.instalment.fact.label)} <Clause clause={term?.clause ?? null} quotes={term?.quotes} />
        {request ? (
          <>
            {'\n'}
            <Words tone="ink">{w.fill(p.request, { number: w.number(request.sequence), status: (m.outgoing.statuses[request.status as keyof typeof m.outgoing.statuses] ?? request.status).toLocaleLowerCase('en') })}</Words>
          </>
        ) : null}
      </>
    );
  };

  const lateNow = !accepted && !waiting && due !== undefined && (today > due || (d?.status === 'delivered' && d.reviewDue !== null && d.reviewDue > due));
  const steps: Step[] = [
    {
      id: 'delivered',
      name: p.delivered,
      state: d ? 'done' : 'open',
      note: deliveredNote(),
      end:
        (d?.actions.remove || d?.actions.takeBack === 'delivery') && justGiven.has(given) ? (
          <Act small onPress={() => takeBack(d, d.actions.remove ? 'remove' : 'delivery')} waiting={undo.isPending}>
            {w.schedule.undo}
          </Act>
        ) : undefined,
    },
    { id: 'review', name: p.review, state: accepted ? 'done' : d?.status === 'defects' || (d?.status === 'delivered' && d.reviewState === 'ended') ? 'risk' : 'open', note: reviewNote() },
    { id: 'accepted', name: p.accepted, state: accepted ? 'done' : lateNow ? 'late' : 'open', note: acceptedNote() },
    { id: 'invoiced', name: p.invoiced, state: d?.request?.status === 'sent' ? 'done' : 'open', note: invoicedNote() },
  ];

  const record = d?.actions.record ? <Act onPress={() => go({ at: 'record' })}>{p.record}</Act> : null;
  const ask = w.fill(p.ask, { party: w.record(party) });
  const asking = (
    <Words as="note" tone="mute">
      {w.fill(p.askNote, { party: w.record(party) })}
    </Words>
  );
  const deliver = !d ? <Act onPress={() => go({ at: 'deliver' })}>{w.more.deliver}</Act> : null;
  const failed = share.error ?? undo.error;
  const open = d?.request;
  return (
    <View>
      <Steps label={p.label} steps={steps} />
      {d?.defectsNote && d.status === 'defects' ? <Quoted>{d.defectsNote}</Quoted> : null}
      {d?.evidenceNote && accepted ? <Quoted>{d.evidenceNote}</Quoted> : null}
      {d?.status === 'delivered' && d.reviewState === 'ended' && d.silence ? (
        <View style={{ marginTop: 12 }}>
          {d.silence.quotes[0] ? <Quoted>{d.silence.quotes[0].quote}</Quoted> : null}
          <Words as="note" tone="mute" style={{ marginTop: 4 }}>
            {p.form.clause} <Clause clause={d.silence.clause} quotes={d.silence.quotes} />
          </Words>
          {d.silence.state === 'changed' ? (
            <Words as="note" weight="600" style={{ marginTop: 6 }}>
              {p.silence}
            </Words>
          ) : null}
        </View>
      ) : null}
      {d?.instalment?.state === 'changed' && d.unrequested?.problem !== 'instalment_changed' ? (
        <Words as="note" weight="600" style={{ marginTop: 10 }}>
          {p.changed}
        </Words>
      ) : null}
      {failed ? (
        <View style={{ marginTop: 12 }}>
          <NotSaved {...why(failed)} />
        </View>
      ) : null}
      <View {...(reaching === 'accepted' ? reach('next') : null)}>
        <Said at="delivered" />
        <Block gap={18}>
          {!d ? (
            roots ? (
              <HeldBy title={w.waits.for} askFirst beside={deliver} />
            ) : (
              <Acts>
                <Go onPress={() => go({ at: 'deliver' })}>{w.more.deliver}</Go>
              </Acts>
            )
          ) : d.actions.countAsAccepted ? (
            // The review has ended in silence, so what that silence counts as comes first. A client who was never asked still can be.
            <View style={{ gap: 14 }}>
              <Acts>
                <Go onPress={() => go({ at: 'count' })}>{p.count}</Go>
                {record}
              </Acts>
              {d.actions.share ? (
                <View style={{ gap: 6 }}>
                  <Acts>
                    <Act onPress={askThem} waiting={share.isPending}>
                      {ask}
                    </Act>
                  </Acts>
                  {asking}
                </View>
              ) : null}
            </View>
          ) : d.actions.share ? (
            <View style={{ gap: 6 }}>
              <Acts>
                <Go onPress={askThem} waiting={share.isPending}>
                  {ask}
                </Go>
                {record}
              </Acts>
              {asking}
            </View>
          ) : d.actions.deliverAgain ? (
            <Acts>
              <Go onPress={() => go({ at: 'again' })}>{p.again}</Go>
            </Acts>
          ) : d.actions.record ? (
            <View style={{ gap: 8 }}>
              {d.shared ? <Words as="note">{w.fill(p.asked, { party: w.record(party) })}</Words> : null}
              <Acts>{record}</Acts>
            </View>
          ) : open ? (
            <Acts>
              <Act
                landing="request"
                onPress={() => {
                  close();
                  router.push(`/plan/documents/outgoing/${open.id}` as Href);
                }}
              >
                {p.open}
              </Act>
            </Acts>
          ) : null}
          {open && open.status !== 'draft' ? (
            <Words as="note" tone="mute" style={{ marginTop: 8 }}>
              {p.frozen}
            </Words>
          ) : null}
          {d?.unrequested ? <Unrequested of={d.unrequested} isManager={data.isProjectManager} onDrafted={() => land('request')} /> : null}
        </Block>
      </View>
    </View>
  );
}

/** What someone wrote, as they wrote it. */
export function Quoted({ children }: { children: string }) {
  const { c } = useLook();
  return (
    <View style={{ marginTop: 10, paddingStart: 14, borderStartWidth: 2, borderColor: c.hair }}>
      <Words as="note" record="whole" weight="400" balance={false}>
        {children}
      </Words>
    </View>
  );
}
