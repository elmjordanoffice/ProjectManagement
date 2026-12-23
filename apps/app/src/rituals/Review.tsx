/**
 * The sprint review as a record (docs/delivery-and-agile.md section 10.2), at
 * `/run/sprint/[number]/review`, offered from the sprint's last day: when it was held and who took
 * part, what was done with its sentence, the product owner's answers, the feedback with what each
 * line became, and what comes next. The team lead and the managers write it; the product owner
 * answers each done item; a manager records a client's product owner's answer said in the room.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { amountPhrase, formatDate, interpolate, isolate, reviewSentenceText, sprintName, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, Group, GroupRow, MoreActions, PageBack, PageHeader, PageSkeleton, RadioGroup, Sheet, Switch, Text, TextField, useToast, type MoreAction } from '../ui';
import { DateField } from '../plan/DatePicker';
import { ritualsErrorText, useProjectId, useRefreshRituals, type ReviewView } from './data';
import { sprintLabel } from '../sprints/words';
import { usePlanLive } from '../plan/data';
import { tookPartText } from './words';

const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
/** An item's name between Arabic quotation marks, the marks inside its own direction, so an English name keeps them at its ends. */
const quoted = (locale: Locale, text: string) => (locale === 'ar' ? isolate(`«${text}»`) : text);

/** The number in the address, or null when it is not a sprint's number. */
export function useSprintNumber(): number | null {
  const params = useLocalSearchParams<{ number?: string }>();
  const n = Number(params.number);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** "Held on" and "Who took part", and what comes next: the record's own fields, saved together. */
function RecordForm({ view }: { view: ReviewView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const w = t.m.agile.review;
  const r = t.m.rituals.review;
  const [heldOn, setHeldOn] = useState(view.review?.heldOn ?? view.sprint.endsOn);
  const [people, setPeople] = useState<string[]>(view.review?.people ?? []);
  const [next, setNext] = useState(view.review?.nextLine ?? '');
  const [choosing, setChoosing] = useState(false);
  const save = useMutation({
    mutationFn: () => client.sprintReview.save.mutate({ projectId, sprintId: view.sprint.id, heldOn, people, nextLine: next.trim() || null, version: view.review?.version ?? null }),
    onSuccess: async () => {
      await refresh();
      toast.success(r.saved);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const chosen = view.people.filter((p) => people.includes(p.id));
  return (
    <Card>
      <View style={{ gap: space[4] }}>
        {/* The app's one date field: on a touch screen a button that opens the calendar, elsewhere a typed day with the calendar beside it. */}
        <DateField label={w.heldOn} value={heldOn} onChange={(iso) => setHeldOn(iso ?? view.sprint.endsOn)} days={{ today: view.today, weekStart: view.weekStart }} />
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {w.tookPart}
          </Text>
          <Text variant="body" tone={chosen.length === 0 ? 'muted' : 'primary'}>
            {chosen.length === 0 ? r.noPeople : tookPartText(t.locale, chosen.map((p) => p.name))}
          </Text>
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={r.choosePeople} variant="quiet" size="small" onPress={() => setChoosing(true)} />
          </View>
        </View>
        <TextField label={w.next} placeholder={r.nextPlaceholder} value={next} onChangeText={setNext} maxLength={280} multiline />
        <View style={{ alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
          <Button label={r.record} variant="primary" block={t.layout === 'phone'} loading={save.isPending} onPress={() => save.mutate()} />
        </View>
      </View>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title={w.tookPart} footer={<Button label={t.m.common.done} variant="secondary" onPress={() => setChoosing(false)} />}>
        <View style={{ gap: space[1] }}>
          {view.people.map((p) => (
            <Switch
              key={p.id}
              row
              label={p.ourSide ? own(t.locale, p.name) : `${own(t.locale, p.name)} · ${own(t.locale, p.party)}`}
              value={people.includes(p.id)}
              onChange={(on) => setPeople((list) => (on ? [...list, p.id] : list.filter((x) => x !== p.id)))}
            />
          ))}
        </View>
      </Sheet>
    </Card>
  );
}

/** The record as those who do not write it read it. */
function RecordRead({ view }: { view: ReviewView }) {
  const t = useTheme();
  const w = t.m.agile.review;
  const r = t.m.rituals.review;
  if (!view.review) {
    return (
      <Card>
        <Text variant="body" tone="muted">
          {r.notRecorded}
        </Text>
      </Card>
    );
  }
  const names = view.people.filter((p) => view.review!.people.includes(p.id)).map((p) => p.name);
  return (
    <Group>
      <GroupRow title={w.heldOn} subtitle={formatDate(t.locale, view.review.heldOn, 'long')} />
      <GroupRow title={w.tookPart} subtitle={names.length === 0 ? r.noPeople : tookPartText(t.locale, names)} />
      {view.review.nextLine ? <GroupRow title={w.next} subtitle={view.review.nextLine} subtitleAuto /> : null}
      <GroupRow title={interpolate(r.readOnly, { name: own(t.locale, view.review.recordedBy) })} />
    </Group>
  );
}

type DoneItem = ReviewView['done'][number];

/** The product owner's answer to one done item, in words. */
function answerText(t: ReturnType<typeof useTheme>, view: ReviewView, item: DoneItem): string {
  const r = t.m.rituals.review.answer;
  const a = item.answer;
  if (!a) return r.waiting;
  const recorded = a.evidence !== 'in_app' && a.recordedBy && view.productOwner;
  if (a.outcome === 'accepted') return recorded ? interpolate(r.recordedBy, { name: own(t.locale, view.productOwner!.name), recorder: own(t.locale, a.recordedBy!) }) : r.accepted;
  return recorded
    ? interpolate(r.returnedBy, { name: own(t.locale, view.productOwner!.name), recorder: own(t.locale, a.recordedBy!), reason: a.reason ?? '' })
    : interpolate(r.returned, { reason: a.reason ?? '' });
}

/** Return with a reason, or record a client's product owner's answer with how it was given. */
function AnswerSheet({ item, view, mode, onClose }: { item: DoneItem; view: ReviewView; mode: 'return' | 'record'; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const w = t.m.agile.review;
  const r = t.m.rituals.review;
  const [outcome, setOutcome] = useState<'accepted' | 'returned'>(mode === 'return' ? 'returned' : 'accepted');
  const [evidence, setEvidence] = useState<'said_in_review' | 'email' | 'letter'>('said_in_review');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const send = useMutation({
    mutationFn: () =>
      mode === 'return'
        ? client.sprintReview.answer.mutate({ projectId, taskId: item.id, outcome: 'returned', reason: reason.trim() })
        : client.sprintReview.recordAnswer.mutate({ projectId, taskId: item.id, outcome, reason: outcome === 'returned' ? reason.trim() : null, evidence, note: note.trim() || null, reviewId: view.review?.id ?? null }),
    onSuccess: async () => {
      await refresh();
      toast.success(outcome === 'accepted' ? t.m.rituals.today.accepted : t.m.rituals.today.returned);
      onClose();
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const needsReason = outcome === 'returned';
  const title = mode === 'return' ? interpolate(r.returnTitle, { item: quoted(t.locale, item.name) }) : interpolate(r.recordTitle, { name: own(t.locale, view.productOwner?.name ?? '') });
  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      description={mode === 'record' ? own(t.locale, item.name) : undefined}
      footer={<Button label={mode === 'return' ? w.return : t.m.agile.standup.save} variant="primary" disabled={needsReason && !reason.trim()} loading={send.isPending} onPress={() => send.mutate()} />}
    >
      <View style={{ gap: space[4] }}>
        {mode === 'record' ? (
          <>
            <RadioGroup
              label={r.outcome}
              value={outcome}
              options={[
                { value: 'accepted', label: w.accept },
                { value: 'returned', label: w.return },
              ]}
              onChange={setOutcome}
            />
            <RadioGroup label={r.evidence} value={evidence} options={(['said_in_review', 'email', 'letter'] as const).map((e) => ({ value: e, label: w.evidence[e] }))} onChange={setEvidence} />
          </>
        ) : null}
        {needsReason ? <TextField label={r.returnReason} value={reason} onChangeText={setReason} maxLength={500} multiline /> : null}
        {mode === 'record' ? <TextField label={r.note} value={note} onChangeText={setNote} maxLength={500} /> : null}
      </View>
    </Sheet>
  );
}

function DoneRow({ item, view }: { item: DoneItem; view: ReviewView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const w = t.m.agile.review;
  const [sheet, setSheet] = useState<'return' | 'record' | null>(null);
  const accept = useMutation({
    mutationFn: () => client.sprintReview.answer.mutate({ projectId, taskId: item.id, outcome: 'accepted', reason: null }),
    onSuccess: async () => {
      await refresh();
      toast.success(t.m.rituals.today.accepted);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const estimate = item.estimateTenths !== null ? amountPhrase(t.locale, view.unit, item.estimateTenths / 10) : null;
  const answerable = item.open && item.answer?.outcome !== 'accepted';
  return (
    <View role="listitem" style={{ gap: space[2], paddingVertical: space[3] }}>
      <Text variant="body" weight="500" autoDirection>
        {estimate ? interpolate(t.m.rituals.review.doneItem, { item: item.name, estimate }) : item.name}
      </Text>
      <Text variant="footnote" tone={item.answer?.outcome === 'returned' ? 'danger' : 'muted'}>
        {answerText(t, view, item)}
      </Text>
      {answerable && view.can.answer ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={w.accept} variant="secondary" size="small" loading={accept.isPending} onPress={() => accept.mutate()} />
          <Button label={w.return} variant="quiet" size="small" onPress={() => setSheet('return')} />
        </View>
      ) : null}
      {answerable && view.can.recordAnswer && view.productOwner ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={interpolate(w.recordAcceptance, { name: own(t.locale, view.productOwner.name) })} variant="quiet" size="small" onPress={() => setSheet('record')} />
        </View>
      ) : null}
      {sheet ? <AnswerSheet item={item} view={view} mode={sheet} onClose={() => setSheet(null)} /> : null}
    </View>
  );
}

type FeedbackLine = ReviewView['feedback'][number];

function FeedbackRow({ line, view }: { line: FeedbackLine; view: ReviewView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const w = t.m.agile.review;
  const r = t.m.rituals.review;
  const done = async (message: string) => {
    await refresh();
    toast.success(message);
  };
  const toBacklog = useMutation({ mutationFn: () => client.sprintReview.feedbackToBacklog.mutate({ projectId, feedbackId: line.id }), onSuccess: () => done(r.madeItem), onError: (e) => toast.error(ritualsErrorText(t.m, e)) });
  const toRequest = useMutation({
    mutationFn: (partyId: string) => client.sprintReview.feedbackToRequest.mutate({ projectId, feedbackId: line.id, partyId }),
    onSuccess: () => done(r.madeRequest),
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const remove = useMutation({ mutationFn: () => client.sprintReview.removeFeedback.mutate({ projectId, feedbackId: line.id }), onSuccess: () => done(t.m.rituals.retro.removed), onError: (e) => toast.error(ritualsErrorText(t.m, e)) });
  const from = line.from ? view.people.find((p) => p.id === line.from) : null;
  const became = line.became === 'item' ? r.became.item : line.became === 'request' ? r.became.request : r.became.noted;
  const actions: MoreAction[] = [];
  if (line.became === 'noted') {
    if (view.can.toBacklog) actions.push({ key: 'backlog', label: w.toBacklog, onPress: () => toBacklog.mutate() });
    if (view.can.toRequest) for (const party of view.parties) actions.push({ key: `request-${party.id}`, label: interpolate(w.requestFrom, { party: own(t.locale, party.name) }), onPress: () => toRequest.mutate(party.id) });
    if (view.can.toBacklog) actions.push({ key: 'remove', label: t.m.rituals.retro.remove, destructive: true, onPress: () => remove.mutate() });
  }
  return (
    <View role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start', paddingVertical: space[3] }}>
      <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
        <Text variant="body" autoDirection>
          {line.line}
        </Text>
        <Text variant="footnote" tone="muted">
          {`${from ? own(t.locale, from.name) : r.noOne} · ${became}`}
        </Text>
      </View>
      {actions.length > 0 ? <MoreActions label={w.feedback} actions={actions} /> : null}
    </View>
  );
}

/** The add field at the foot of the feedback: a line, and who said it, or no one named. */
function AddFeedback({ view }: { view: ReviewView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const r = t.m.rituals.review;
  const [line, setLine] = useState('');
  const [from, setFrom] = useState<string>('none');
  const [choosing, setChoosing] = useState(false);
  const add = useMutation({
    mutationFn: () => client.sprintReview.addFeedback.mutate({ projectId, reviewId: view.review!.id, line: line.trim(), fromPersonId: from === 'none' ? null : from }),
    onSuccess: async () => {
      setLine('');
      setFrom('none');
      await refresh();
      toast.success(r.feedbackAdded);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const person = view.people.find((p) => p.id === from);
  return (
    <View style={{ gap: space[3] }}>
      <TextField label={r.addFeedback} value={line} onChangeText={setLine} maxLength={500} multiline />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
        <Button label={`${r.from}: ${person ? own(t.locale, person.name) : r.noOne}`} variant="quiet" size="small" onPress={() => setChoosing(true)} />
        <Button label={r.addFeedback} variant="secondary" size="small" disabled={!line.trim()} loading={add.isPending} onPress={() => add.mutate()} />
      </View>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title={r.from}>
        <RadioGroup
          label={r.from}
          value={from}
          options={[{ value: 'none', label: r.noOne }, ...view.people.map((p) => ({ value: p.id, label: own(t.locale, p.name) }))]}
          onChange={(v) => {
            setFrom(v);
            setChoosing(false);
          }}
        />
      </Sheet>
    </View>
  );
}

export function ReviewScreen() {
  usePlanLive();
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const projectId = useProjectId();
  const number = useSprintNumber();
  const query = useQuery(trpc.sprintReview.get.queryOptions({ projectId, number: number ?? 1 }, { enabled: !!projectId && number !== null, retry: false }));
  const back = <PageBack label={number ? sprintName(t.locale, number) : t.m.agile.pages.sprint} onPress={() => router.push((number ? `/run/sprint/${number}` : '/run/sprint') as Href)} />;
  if (query.isPending) return <PageSkeleton rows={4} />;
  if (!query.data) return <ErrorState message={ritualsErrorText(t.m, query.error)} onRetry={() => void query.refetch()} />;
  const v = query.data;
  const w = t.m.agile.review;
  const r = t.m.rituals.review;
  const sprint = sprintLabel(t.locale, v.sprint);
  const writes = v.can.record;
  const record =
    !v.sprint.offered && !v.review ? (
      <Text variant="body" tone="muted">
        {interpolate(r.notYet, { date: formatDate(t.locale, v.sprint.endsOn, 'long') })}
      </Text>
    ) : writes ? (
      <RecordForm key={v.review?.version ?? 'new'} view={v} />
    ) : (
      <RecordRead view={v} />
    );
  // On a phone, what was done and the feedback come first, in one column, and the record's own fields after them (section 10.2).
  const phone = t.layout === 'phone';
  return (
    <View style={{ gap: space[5] }}>
      {back}
      <PageHeader title={interpolate(r.title, { sprint })} />
      <Card>
        <Text variant="title2" level={2} testID="review-sentence">
          {reviewSentenceText(t.locale, { ...v.figures, unit: v.unit })}
        </Text>
      </Card>
      {phone ? null : record}
      <View style={{ gap: space[2] }}>
        <Text variant="headline" level={2}>
          {w.whatWasDone}
        </Text>
        {v.done.length === 0 ? (
          <Text variant="body" tone="muted">
            {r.nothingDone}
          </Text>
        ) : (
          <Card>
            <View role="list" aria-label={w.answers}>
              {v.done.map((item) => (
                <DoneRow key={item.id} item={item} view={v} />
              ))}
            </View>
          </Card>
        )}
      </View>
      {v.review ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {w.feedback}
          </Text>
          <Card>
            <View style={{ gap: space[2] }}>
              {v.feedback.length === 0 ? (
                <Text variant="body" tone="muted">
                  {r.nothingYet}
                </Text>
              ) : (
                <View role="list" aria-label={w.feedback}>
                  {v.feedback.map((line) => (
                    <FeedbackRow key={line.id} line={line} view={v} />
                  ))}
                </View>
              )}
              {writes ? <AddFeedback view={v} /> : null}
            </View>
          </Card>
        </View>
      ) : null}
      {phone ? record : null}
    </View>
  );
}
