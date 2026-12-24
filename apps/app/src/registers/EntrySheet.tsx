/**
 * An entry's sheet (docs/spaces-and-registers.md section 6): a side sheet on desktop and tablet, a
 * full-height sheet on a phone, opened from the address (`?entry=`). It holds every field, the
 * sources, the links, the history and, for the person who may, the status in one tap: the owner's
 * "Still likely", which records a review and moves the next review to the next dated report of the
 * communication plan (section 6.2), whether the owner manages the project or is on its team,
 * "Happened" and "Closed", and each other kind's own statuses. For a draft the managers confirm it,
 * an ink primary button, or set it aside; a confirmed entry they correct, or set aside with a reason.
 * An open issue of the issue log also offers them "Decide this issue", which opens the decision on it,
 * or the one already open, on its page (docs/spaces-and-registers.md section 10).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { ENTRY_STATUSES_3B, entryNeedsAttention, type RegisterKind } from '@almodeer/domain';
import { formatDate, interpolate, sourceLabel } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { parseDay } from '../lib/dates';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSeesPlan } from '../plan/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, DeputyStone, Divider, ErrorState, Sheet, Skeleton, Tag, Text, TextField, useToast } from '../ui';
import { useEntry, useLinks, useManagesRegisters, useMessageDates, useNextReport, useRefreshRegisters, type Entry, type EntryDetail } from './data';
import { EntryForm } from './EntryForm';
import { ReasonSheet } from './Page';
import { personWord, ratingWord, statusWord, writtenTitle, type Words } from './words';
import { CommentThread } from '../status/Comments';
import { LessonScopeSheet } from '../knowledge/LessonExtras';
import { costLines, own } from '../knowledge/words';
import { RiskOrigin } from '../knowledge/RiskOrigin';
import type { CostOrSaving } from '@almodeer/domain';

type Tap = { key: string; label: string; status: string | null; reviewed: boolean };

/** The one-tap statuses an entry offers while open, and "Open again" once it is not. */
function tapsFor(w: Words, kind: RegisterKind, open: boolean): Tap[] {
  const t = w.m.registerPages.tap;
  const opened = ENTRY_STATUSES_3B[kind][0] as string;
  if (!open) return ENTRY_STATUSES_3B[kind].length > 1 ? [{ key: 'reopen', label: t.reopen, status: opened, reviewed: false }] : [];
  switch (kind) {
    case 'risk':
      return [
        { key: 'still', label: t.stillLikely, status: null, reviewed: true },
        { key: 'happened', label: t.happened, status: 'happened', reviewed: false },
        { key: 'closed', label: t.closed, status: 'closed', reviewed: false },
      ];
    case 'issue':
      return [{ key: 'resolved', label: t.resolved, status: 'resolved', reviewed: false }];
    case 'assumption':
      return [
        { key: 'verified', label: t.verified, status: 'confirmed', reviewed: false },
        { key: 'wrong', label: t.provedWrong, status: 'proved_wrong', reviewed: false },
      ];
    case 'dependency':
      return [
        { key: 'met', label: t.met, status: 'met', reviewed: false },
        { key: 'dropped', label: t.dropped, status: 'dropped', reviewed: false },
      ];
    case 'lesson':
      return [{ key: 'applied', label: t.applied, status: 'applied', reviewed: false }];
    default:
      return [];
  }
}

/** One field: its label above its words. */
function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text variant="footnote" weight="600" tone="muted">
        {label}
      </Text>
      {/* People's words start at their own side: an English paragraph in an Arabic sheet reads from the left. */}
      <Text variant="body" autoDirection align="own">
        {value}
      </Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="headline" level={3}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Every field of the entry's kind, in words. */
function Fields({ detail, w, people }: { detail: EntryDetail; w: Words; people: Map<string, string> }) {
  const e = detail.entry;
  const f = e.fields as Record<string, unknown>;
  const p = w.m.registerPages;
  const text = (key: string) => (typeof f[key] === 'string' ? (f[key] as string) : null);
  const date = (key: string) => (typeof f[key] === 'string' ? formatDate(w.locale, f[key] as string) : null);
  const who = (key: string) => (typeof f[key] === 'string' ? (people.get(f[key] as string) ?? null) : null);
  const rows: [string, string | null][] = [[p.form.description, e.description]];
  switch (e.kind) {
    case 'risk':
      rows.push(
        [p.fields.likelihood, ratingWord(w, 'likelihood', (f.likelihood ?? null) as never)],
        [p.fields.impact, ratingWord(w, 'impact', (f.impact ?? null) as never)],
        [p.fields.cause, text('cause')],
        [p.fields.effect, text('effect')],
        [p.fields.response, text('response')],
        [p.fields.earlySign, text('earlySign')],
      );
      break;
    case 'assumption':
      rows.push([p.fields.restsOn, text('restsOn')], [p.fields.whoCanConfirm, who('whoCanConfirm')], [p.fields.confirmBy, date('confirmBy')]);
      break;
    case 'issue':
      rows.push([p.fields.issueImpact, text('impact')], [p.fields.action, text('action')]);
      break;
    case 'dependency':
      rows.push(
        [p.fields.needed, text('needed')],
        [p.fields.onPerson, who('onPersonId')],
        [p.fields.neededBy, date('neededBy')],
        [p.fields.direction, typeof f.direction === 'string' ? p.directions[f.direction as 'we_wait' | 'they_wait'] : null],
      );
      break;
    case 'lesson':
      rows.push(
        [p.fields.whatHappened, text('whatHappened')],
        [p.fields.learned, text('learned')],
        [p.fields.nextTime, text('nextTime')],
        // How the cost was worked out on its own line, set apart, under the amount.
        [w.m.knowledge.costOrSaving.label, ((c) => (c ? [c.amount, c.how ? own(w.locale, c.how) : null].filter(Boolean).join('\n') : null))(costLines(w.locale, f.costOrSaving as CostOrSaving | null | undefined))],
        [w.m.knowledge.tags.label, e.tags.join(w.locale === 'ar' ? '، ' : ', ') || null],
        [w.m.knowledge.scope.question, e.state === 'confirmed' ? w.m.knowledge.scope[e.scope === 'organisation' ? 'shared' : 'kept'] : null],
      );
      break;
    case 'benefit':
      rows.push([p.fields.measure, text('measure')], [p.fields.startingValue, text('startingValue')], [p.fields.target, text('target')], [p.fields.targetDate, date('targetDate')]);
      break;
  }
  // An assumption is short of nothing without an owner: who can verify it is among its fields above.
  if (e.kind !== 'assumption' || e.owner) rows.push([p.form.owner, personWord(w, e.owner)]);
  rows.push([p.form.named, e.named.map((n) => personWord(w, n)).join(w.locale === 'ar' ? '، ' : ', ') || null], [p.form.sharing, p.sharing[e.sharing]]);
  return (
    <View style={{ gap: space[3] }}>
      {rows.map(([label, value]) => (
        <Field key={label} label={label} value={value} />
      ))}
    </View>
  );
}

/** The owner's one tap, and each kind's own statuses. */
function StatusTaps({ detail }: { detail: EntryDetail }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const manages = useManagesRegisters();
  const risk = detail.entry.kind === 'risk';
  // The managers read the communication plan's dates; an owner on the team reads only the next report's date.
  const dates = useMessageDates(risk);
  const next = useNextReport(risk && !manages);
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [day, setDay] = useState('');
  const e = detail.entry;
  const tap = t.m.registerPages.tap;
  const proposed = (manages ? dates.data?.nextReport : next.data?.on) ?? null;
  const set = useMutation(
    trpc.registers.setStatus.mutationOptions({
      onSuccess: async (_, input) => {
        await refresh();
        setPicking(false);
        setNote('');
        toast.success(input.reviewed && input.reviewOn ? interpolate(tap.reviewed, { date: formatDate(t.locale, input.reviewOn, 'long') }) : interpolate(tap.recorded, { status: statusWord(w, e.kind, input.status ?? e.status) }));
      },
      onError: () => toast.error(t.m.registerPages.form.changedElsewhere),
    }),
  );
  const taps = tapsFor(w, e.kind, e.open);
  if (taps.length === 0) return null;
  const record = (x: Tap, reviewOn: string | null) =>
    set.mutate({ entryId: e.id, version: e.version, status: x.status, reviewed: x.reviewed, reviewOn, note: note.trim() ? note.trim() : null });
  const still = taps.find((x) => x.key === 'still');
  const pickedDay = parseDay(day);
  return (
    <Section title={tap.title}>
      {e.asksIfHeld ? <Text variant="body">{t.m.registerPages.asksIfHeld}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {taps.map((x) => (
          <Button
            key={x.key}
            label={x.label}
            // The proposed date is read before "Still likely" records it, so the tap never asks for a date it has.
            disabled={x.key === 'still' && (manages ? dates.isLoading : next.isLoading)}
            loading={set.isPending && set.variables?.status === x.status && set.variables.reviewed === x.reviewed}
            onPress={() => {
              if (x.key !== 'still') return record(x, null);
              if (proposed) return record(x, proposed);
              setPicking(true);
            }}
          />
        ))}
      </View>
      {still && proposed ? (
        <Text variant="footnote" tone="muted">
          {interpolate(tap.nextReview, { date: formatDate(t.locale, proposed, 'long') })}
        </Text>
      ) : null}
      {still && picking ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" tone="muted">
            {manages ? tap.pickReview : tap.pickReviewOwner}
          </Text>
          <DateField label={tap.reviewOn} value={day} onChangeText={setDay} />
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={tap.record} variant="primary" disabled={!pickedDay} loading={set.isPending} onPress={() => pickedDay && record(still, pickedDay)} />
          </View>
        </View>
      ) : null}
      <TextField label={tap.note} value={note} onChangeText={setNote} maxLength={500} />
    </Section>
  );
}

const FEMININE: ReadonlySet<string> = new Set(['issue', 'dependency', 'benefit']);

export function EntrySheet({ entryId, onClose }: { entryId: string | null; onClose: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const manages = useManagesRegisters();
  const sees = useSeesPlan();
  const tasks = useTaskSheet();
  const { project } = useSession();
  const router = useRouter();
  const detail = useEntry(entryId);
  const links = useLinks();
  const [correcting, setCorrecting] = useState(false);
  const [settingAside, setSettingAside] = useState(false);
  // A lesson is confirmed with who may learn from it, and a confirmed one's answer changed (docs/knowledge-and-archive.md section 13.2).
  const [scoping, setScoping] = useState(false);
  const confirm = useMutation(
    trpc.registers.confirm.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(p.drafts.confirmed);
      },
      onError: () => toast.error(p.form.changedElsewhere),
    }),
  );
  const decide = useMutation(
    trpc.decisions.fromIssue.mutationOptions({
      onSuccess: (decision) => {
        onClose();
        router.push(`/plan/decisions/${decision.id}` as Href);
      },
      onError: () => toast.error(p.form.changedElsewhere),
    }),
  );
  const aside = useMutation(
    trpc.registers.setAside.mutationOptions({
      onSuccess: async () => {
        setSettingAside(false);
        await refresh();
        toast.success(p.drafts.setAsideDone);
        onClose();
      },
      onError: () => toast.error(p.form.changedElsewhere),
    }),
  );
  const d = detail.data;
  const e = d?.entry;
  // The Arabic nouns for an issue, a dependency and a benefit are feminine, and the verbs about them agree.
  const feminine = !!e && FEMININE.has(e.kind);
  const attention = !!e && entryNeedsAttention(e);
  const people = new Map<string, string>();
  for (const n of [...(e?.named ?? []), e?.verifier, e?.onPerson]) if (n) people.set(n.id, personWord(w, n));
  const phone = t.layout === 'phone';
  const title = e ? writtenTitle(w, e.label ? `${e.label} · ${e.title}` : e.title) : p.sheet.fields;
  const others = (links.data?.links ?? []).flatMap((l) => (e && l.from.id === e.id ? [{ relation: l.relation, end: l.to }] : e && l.to.id === e.id ? [{ relation: l.relation, end: l.from }] : []));
  return (
    <Sheet open={!!entryId} onClose={onClose} title={title} placement="end" detent="full" width={560}>
      {detail.isPending ? (
        <View aria-busy style={{ gap: space[3] }}>
          <Skeleton width="60%" />
          <Skeleton height={80} />
        </View>
      ) : !d || !e ? (
        <ErrorState notFound={p.sheet.notFound} detail={detail.error ? detail.error.message : 'notFound'} onRetry={() => void detail.refetch()} />
      ) : (
        <View style={{ gap: space[5] }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
            {e.state === 'draft' ? <Tag label={p.sheet.draft} /> : null}
            <Tag label={p.kinds[e.kind]} />
            <Tag label={statusWord(w, e.kind, e.status)} />
            {/* As the list flags it: late first, else needing attention, by the one rule of section 6.2; a question is asked below. */}
            {e.pastItsDate ? <Tag label={p.pastDate} /> : attention && !e.asksIfHeld ? <Tag label={p.needsAttention} /> : null}
          </View>
          {e.state === 'draft' && manages ? (
            <View style={{ gap: space[2] }}>
              {e.why ? (
                <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
                  <DeputyStone size={14} />
                  <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
                    {`${p.sheet.why}: ${e.why}`}
                  </Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                {/* Confirming a draft is an ink button, not the orange of the page's one main action. */}
                <Button
                  label={p.drafts.confirm}
                  variant="inverse"
                  block={phone}
                  loading={confirm.isPending}
                  onPress={() => (e.kind === 'lesson' ? setScoping(true) : confirm.mutate({ table: 'register_entry', id: e.id, version: e.version }))}
                />
                <Button label={p.sheet.correct} block={phone} onPress={() => setCorrecting(true)} />
                <Button label={p.drafts.setAside} variant="quiet" block={phone} loading={aside.isPending} onPress={() => aside.mutate({ table: 'register_entry', id: e.id, version: e.version, reason: null })} />
              </View>
            </View>
          ) : null}
          {e.state === 'confirmed' && e.canSetStatus ? <StatusTaps detail={d} /> : null}
          <Section title={p.sheet.fields}>
            <Fields detail={d} w={w} people={people} />
          </Section>
          {e.kind === 'risk' && manages ? <RiskOrigin riskId={e.id} /> : null}
          <Section title={p.sheet.sources}>
            {d.quotes.length === 0 && e.refs.length === 0 && !d.checkin ? (
              <Text variant="footnote" tone="muted">
                {p.sheet.noSources}
              </Text>
            ) : null}
            {d.quotes.map((q) => (
              <Button
                key={q.citationId}
                label={q.clauseRef ? interpolate(t.m.outgoingDoc.clause, { clause: q.clauseRef }) : q.documentTitle}
                variant="quiet"
                size="small"
                onPress={() => {
                  onClose();
                  router.push(`/plan/documents/${q.documentId}?passage=${q.passageId}` as Href);
                }}
              />
            ))}
            {e.refs.map((r) => (
              <Text key={`${r.kind}${r.id}`} variant="footnote" autoDirection>
                {sourceLabel(t.locale, r)}
              </Text>
            ))}
            {d.checkin ? (
              <Text variant="footnote" tone="muted">
                {interpolate(p.sheet.checkin, { name: d.checkin.person ?? '', date: formatDate(t.locale, d.checkin.checkedOn) })}
              </Text>
            ) : null}
          </Section>
          {others.length > 0 ? (
            <Section title={p.sheet.links}>
              {others.map((o, i) =>
                o.end.type === 'plan_task' && o.end.id && sees ? (
                  <Button key={i} label={`${p.relations[o.relation as keyof typeof p.relations] ?? o.relation}: ${o.end.label ?? ''}`} variant="quiet" size="small" onPress={() => tasks.open(o.end.id!)} />
                ) : (
                  <Text key={i} variant="footnote" autoDirection>
                    {`${p.relations[o.relation as keyof typeof p.relations] ?? o.relation}: ${o.end.label ?? ''}`}
                  </Text>
                ),
              )}
            </Section>
          ) : null}
          <Section title={p.sheet.history}>
            <Text variant="footnote" tone="muted">
              {interpolate(feminine ? p.sheet.raisedOnFeminine : p.sheet.raisedOn, { date: formatDate(t.locale, e.raisedOn, 'long') })}
            </Text>
            {e.lastReviewedOn ? (
              <Text variant="footnote" tone="muted">
                {interpolate(p.sheet.lastReviewed, { date: formatDate(t.locale, e.lastReviewedOn, 'long') })}
              </Text>
            ) : null}
            {e.closedOn ? (
              <Text variant="footnote" tone="muted">
                {interpolate(feminine ? p.sheet.closedOnFeminine : p.sheet.closedOn, { date: formatDate(t.locale, e.closedOn, 'long') })}
              </Text>
            ) : null}
            {e.note ? (
              <Text variant="footnote" autoDirection>
                {e.note}
              </Text>
            ) : null}
          </Section>
          {/* Comments on a risk (docs/reports-and-sponsor.md section 11.2), for those who read it; its box says who can read them. */}
          {e.kind === 'risk' && e.state === 'confirmed' && project ? (
            <CommentThread target={{ projectId: project.id, subjectType: 'register_entry', subjectId: e.id, readers: { kind: 'risk' } }} />
          ) : null}
          {e.state === 'confirmed' && manages ? (
            <>
              <Divider />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                {e.kind === 'issue' && e.status === 'open' && project ? (
                  <Button
                    label={t.m.money.decisions.decideIssue}
                    variant="secondary"
                    block={phone}
                    loading={decide.isPending}
                    onPress={() => decide.mutate({ projectId: project.id, entryId: e.id, language: t.locale })}
                  />
                ) : null}
                <Button label={p.sheet.correct} block={phone} onPress={() => setCorrecting(true)} />
                {e.kind === 'lesson' ? <Button label={t.m.knowledge.scope.change} block={phone} onPress={() => setScoping(true)} /> : null}
                <Button label={p.sheet.setAside} variant="quiet" block={phone} onPress={() => setSettingAside(true)} />
              </View>
            </>
          ) : null}
        </View>
      )}
      {e && project && correcting ? <EntryForm open kind={e.kind} entry={e} onClose={() => setCorrecting(false)} /> : null}
      {e && e.kind === 'lesson' && scoping && manages ? <LessonScopeSheet entry={e as Entry} onClose={() => setScoping(false)} /> : null}
      <ReasonSheet
        open={settingAside && !!e}
        title={p.sheet.setAsideTitle}
        body={p.sheet.setAsideBody}
        confirmLabel={p.sheet.setAside}
        busy={aside.isPending}
        onConfirm={(reason) => e && aside.mutate({ table: 'register_entry', id: e.id, version: e.version, reason })}
        onCancel={() => setSettingAside(false)}
      />
    </Sheet>
  );
}
