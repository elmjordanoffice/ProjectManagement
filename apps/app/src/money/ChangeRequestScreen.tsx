/**
 * A client request's page, /plan/scope/changes/[id] (docs/living-plans.md section 8; docs/spaces-and-
 * registers.md section 9): the request as received, quoted, with who sent it, when, and the date to
 * assess it by with the contract rule that set it; what the contract says about scope, with its
 * quotes; Deputy's reading in Deputy's edge, its clauses quoted word for word, labelled when the answer
 * is hand-written; the decision with the three options worded by code, decided by the project manager
 * alone with a reason; and, treated as a change, its change request, completed, approved, exported,
 * marked sent and signed, declined or withdrawn. Everything works with Deputy off. The managers only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { detailLine, formatDate, interpolate, isolate, keptDroppedText, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { WORKING_POLL_MS } from '../commitments/data';
import { enteredDay, parseDay } from '../lib/dates';
import { openFileLink } from '../lib/files';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { DocumentBody } from '../living/OutgoingScreen';
import { Chip } from '../plan/TaskSheet';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { SignedCopy } from '../archive/SignedCopy';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DateField, ErrorState, Group, GroupRow, PageBack, PageHeader, PageSkeleton, RadioGroup, Segmented, Sheet, Status, Tag, Text, TextField, useToast } from '../ui';
import { CopyIcon, DownloadSimpleIcon, PencilSimpleIcon, SealCheckIcon } from '../ui/icons';
import { DeputyStone } from '../ui/DeputyStone';
import { moneyErrorText, useManagesProject, useRefreshMoney, type ChangePage } from './data';
import { RequestToBacklog } from '../sprints/RequestToBacklog';
import { optionConsequence, optionLabel } from './decisionWords';

type Quote = NonNullable<ChangePage['reading']>['relied'][number];

/** The option a reading points to: Deputy reads it this way. Unclear points to asking the client. */
const READING_OPTION = { in_scope: 'in_scope', change: 'change', unclear: 'ask_client' } as const;

export default function ChangeRequestScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const manages = useManagesProject();
  const { project } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [language, setLanguage] = useState<Locale | null>(null);
  const c = t.m.money.changes;
  const page = useQuery(
    trpc.changes.get.queryOptions({ projectId: project?.id ?? '', id: id ?? '', language: language ?? undefined }, { enabled: !!project && !!id && manages, placeholderData: (prev) => prev, refetchInterval: (q) => (q.state.data?.deputy.running ? WORKING_POLL_MS : false) }),
  );
  if (!manages) return <Redirect href={'/plan' as Href} />;
  const back = <PageBack label={c.back} onPress={() => router.push('/plan/scope?view=changes' as Href)} style={{ marginBottom: space[3] }} />;
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) {
    return (
      <View>
        {back}
        <ErrorState notFound={c.notFound} onRetry={() => void page.refetch()} detail={page.error?.message} />
      </View>
    );
  }
  const p = page.data;
  const r = p.request;
  return (
    <View>
      {back}
      {/* The request is the page's title, with its number and status above it; the back link names the place. A request too long for a title is quoted in its card instead. */}
      <PageHeader fact={detailLine(t.locale, [r.label, c.statuses[r.status]])} title={titled(r.request) ? r.request : r.label} />
      <View style={{ gap: space[6] }}>
        <Request page={p} />
        <Scope page={p} />
        <Reading page={p} />
        <Decision page={p} />
        <RequestToBacklog requestId={r.id} status={r.status} />
        {p.document ? <Document page={p} language={language ?? p.document.language} onLanguage={setLanguage} /> : null}
      </View>
    </View>
  );
}

/** The longest request that is the page's title; a longer one is quoted in its card under its number. */
const TITLE_MAX = 160;
const titled = (request: string) => request.length <= TITLE_MAX;

function QuoteLine({ q }: { q: Quote }) {
  const t = useTheme();
  const d = t.m.outgoingDoc;
  return (
    <Text variant="body" lang={q.language} autoDirection>
      {q.clauseRef ? interpolate(d.clauseQuote, { clause: q.clauseRef, quote: isolate(q.quote) }) : interpolate(d.contractQuote, { quote: isolate(q.quote) })}
    </Text>
  );
}

function Request({ page }: { page: ChangePage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const c = t.m.money.changes;
  const r = page.request;
  const [setting, setSetting] = useState(false);
  const [assessBy, setAssessBy] = useState('');
  const day = (iso: string) => formatDate(t.locale, iso, 'long');
  const save = useMutation({
    mutationFn: () => client.changes.setAssessBy.mutate({ id: r.id, version: r.version, assessBy: parseDay(assessBy)! }),
    onSuccess: async () => {
      setSetting(false);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const late = r.status === 'assessing' && !!r.assessBy && r.assessBy < page.today;
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }}>
        {titled(r.request) ? null : (
          <Text variant="headline" level={2} autoDirection testID="request-text">
            {interpolate(t.m.money.changeDoc.requestQuote, { request: isolate(r.request) })}
          </Text>
        )}
        <Group>
          <GroupRow title={c.columns.from} subtitle={r.from?.name ?? c.noOne} subtitleAuto={!!r.from} />
          <GroupRow title={c.columns.receivedOn} subtitle={day(r.receivedOn)} />
          <GroupRow
            title={c.assessBy}
            subtitle={
              r.assessBy
                ? detailLine(t.locale, [day(r.assessBy), r.assessRule ? (r.assessRule.clause ? interpolate(c.assessRuleClause, { clause: r.assessRule.clause, rule: isolate(r.assessRule.label) }) : interpolate(c.assessRule, { rule: isolate(r.assessRule.label) })) : c.enteredByManager])
                : c.noResponseTime
            }
            trailing={late ? <Status tone="red" label={t.m.money.decisions.late} /> : undefined}
            description={late ? t.m.money.decisions.late : undefined}
          />
        </Group>
        {!r.assessRule && r.status === 'assessing' ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={c.setAssessBy} variant="secondary" onPress={() => setSetting(true)} />
          </View>
        ) : null}
      </View>
      <Sheet open={setting} onClose={() => setSetting(false)} title={c.setAssessBy} footer={<Button label={t.m.money.budget.save} variant="primary" disabled={!parseDay(assessBy)} loading={save.isPending} onPress={() => save.mutate()} />}>
        <DateField label={c.assessBy} value={assessBy} onChangeText={setAssessBy} />
      </Sheet>
    </Card>
  );
}

function Scope({ page }: { page: ChangePage }) {
  const t = useTheme();
  const c = t.m.money.changes;
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={2}>
        {c.contractScope}
      </Text>
      {page.scope.length === 0 ? (
        <Text variant="body" tone="muted">
          {c.noScope}
        </Text>
      ) : (
        page.scope.map((s) => (
          <Card key={s.id} padding={space[4]}>
            <View style={{ gap: space[2] }}>
              <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', flexWrap: 'wrap' }}>
                <Tag label={s.boundary === 'included' ? c.included : c.excluded} outline />
                <Text variant="body" weight="600" autoDirection style={{ flex: 1, minWidth: 0 }}>
                  {s.statement}
                </Text>
              </View>
              {s.quotes.map((q) => (
                <QuoteLine key={q.citationId} q={q} />
              ))}
            </View>
          </Card>
        ))
      )}
    </View>
  );
}

function Reading({ page }: { page: ChangePage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const c = t.m.money.changes;
  const w = t.m.money.decisions;
  const open = page.decisions.at(-1)?.status === 'open';
  const ask = useMutation({
    mutationFn: () => client.changes.askDeputy.mutate({ id: page.request.id, language: t.locale }),
    onSuccess: async () => {
      toast.success(w.deputyQueued);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const reading = page.reading;
  if (!reading && !open) return null;
  return (
    <View style={{ gap: space[3] }}>
      {reading ? (
        // Deputy's reading carries its mark on a neutral card: orange is kept for the one main action and the current place.
        <Card padding={space[5]}>
          <View style={{ gap: space[3] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <DeputyStone size={14} />
              <Text variant="headline" level={2} style={{ flex: 1 }}>
                {c.deputyReading[reading.reading]}
              </Text>
            </View>
            <Text variant="body" autoDirection>
              {reading.reason}
            </Text>
            {reading.relied.length > 0 ? (
              <View style={{ gap: space[2] }}>
                <Text variant="footnote" weight="600">
                  {c.relied}
                </Text>
                {reading.relied.map((q) => (
                  <QuoteLine key={q.citationId} q={q} />
                ))}
              </View>
            ) : null}
            {reading.procedure.length > 0 ? (
              <View style={{ gap: space[2] }}>
                <Text variant="footnote" weight="600">
                  {c.procedure}
                </Text>
                {reading.procedure.map((q) => (
                  <QuoteLine key={q.citationId} q={q} />
                ))}
              </View>
            ) : null}
            <Text variant="footnote" tone="muted">
              {[keptDroppedText(t.locale, reading.kept, reading.dropped), reading.handWritten ? w.handWritten : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </Card>
      ) : null}
      {page.deputy.running ? <Notice tone="deputy" busy>{c.deputyChecking}</Notice> : null}
      {page.deputy.failed && !page.deputy.running ? <Notice tone="warning">{c.deputyFailed}</Notice> : null}
      {!page.deputy.available && open ? (
        <Text variant="footnote" tone="muted">
          {c.deputyOff}
        </Text>
      ) : null}
      {page.deputy.available && !page.deputy.read && open ? (
        <Text variant="footnote" tone="muted">
          {t.m.money.errors.noReading}
        </Text>
      ) : null}
      {page.deputy.available && page.deputy.read && open && !page.deputy.running ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={c.askDeputy} variant="secondary" loading={ask.isPending} onPress={() => ask.mutate()} />
        </View>
      ) : null}
    </View>
  );
}

function Decision({ page }: { page: ChangePage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const c = t.m.money.changes;
  const w = t.m.money.decisions;
  const current = page.decisions.find((d) => d.id === page.currentDecisionId) ?? null;
  const [deciding, setDeciding] = useState(false);
  const [option, setOption] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const marked = page.reading ? READING_OPTION[page.reading.reading] : null;
  const decide = useMutation({
    mutationFn: () => client.decisions.decide.mutate({ id: current!.id, version: current!.version, optionId: option!, reason: reason.trim(), agreedWith: [], lookBackOn: null, language: t.locale }),
    onSuccess: async () => {
      setDeciding(false);
      toast.success(w.decided);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const again = useMutation({
    mutationFn: () => client.changes.decideAgain.mutate({ id: page.request.id, language: t.locale }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  if (!current) return null;
  const day = (iso: string) => formatDate(t.locale, iso, 'long');
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={2}>
        {c.decisionTitle}
      </Text>
      {page.decisions
        .filter((d) => d.id !== current.id)
        .map((d) => {
          const chosen = d.options.find((o) => o.id === d.chosen);
          return (
            <Card key={d.id} padding={space[4]}>
              <Text variant="body" weight="600">
                {chosen ? optionLabel(t.locale, chosen) : ''}
              </Text>
              <Text variant="body" autoDirection>
                {d.reason}
              </Text>
              <Text variant="footnote" tone="muted">
                {[d.decidedOn ? interpolate(w.decidedBy, { name: d.decidedBy ?? '', date: day(d.decidedOn) }) : null, c.replaced].filter(Boolean).join(' · ')}
              </Text>
            </Card>
          );
        })}
      {current.options.map((o) => {
        const chosen = current.chosen === o.id;
        return (
          <Card key={o.id} padding={space[4]}>
            <View style={{ gap: space[2] }}>
              <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', flexWrap: 'wrap' }}>
                <Text variant="headline" level={3} style={{ flex: 1, minWidth: 0 }}>
                  {optionLabel(t.locale, o)}
                </Text>
                {chosen ? <Tag label={w.chosen} /> : null}
                {marked === o.id ? <Tag label={c.readsThisWay} outline /> : null}
              </View>
              <Text variant="body">{optionConsequence(t.locale, o)}</Text>
              {o.id === 'change' && page.scopePlanChanges ? (
                <View style={{ gap: space[1] }}>
                  <Text variant="footnote" weight="600">
                    {c.fromScopePlan}
                  </Text>
                  <Text variant="footnote" autoDirection>
                    {page.scopePlanChanges}
                  </Text>
                </View>
              ) : null}
            </View>
          </Card>
        );
      })}
      {current.status === 'decided' ? (
        <Card padding={space[4]}>
          <View style={{ gap: space[1] }}>
            <Text variant="footnote" tone="muted">
              {w.reason}
            </Text>
            <Text variant="body" autoDirection>
              {current.reason}
            </Text>
            <Text variant="footnote" tone="muted">
              {current.decidedOn ? interpolate(w.decidedBy, { name: current.decidedBy ?? '', date: day(current.decidedOn) }) : ''}
            </Text>
          </View>
        </Card>
      ) : null}
      {page.canDecide ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={w.decide} icon={SealCheckIcon} variant="primary" onPress={() => setDeciding(true)} />
        </View>
      ) : current.status === 'open' ? (
        <Text variant="footnote" tone="muted">
          {w.onlyPm}
        </Text>
      ) : null}
      {current.status === 'decided' && current.chosen === 'ask_client' ? (
        <View style={{ gap: space[2], alignItems: 'flex-start' }}>
          <Text variant="footnote" tone="muted">
            {c.decideAgainBody}
          </Text>
          <Button label={c.decideAgain} variant="secondary" loading={again.isPending} onPress={() => again.mutate()} />
        </View>
      ) : null}
      <Sheet
        open={deciding}
        onClose={() => setDeciding(false)}
        title={interpolate(w.decideTitle, { question: page.request.label })}
        width={620}
        footer={<Button label={w.decide} variant="primary" disabled={!option || !reason.trim()} loading={decide.isPending} onPress={() => decide.mutate()} />}
      >
        <View style={{ gap: space[4] }}>
          <RadioGroup<string> label={w.choose} value={option} onChange={setOption} options={current.options.map((o) => ({ value: o.id, label: optionLabel(t.locale, o), hint: optionConsequence(t.locale, o) ?? undefined }))} />
          <TextField label={w.reason} help={w.reasonHelp} value={reason} onChangeText={setReason} multiline maxLength={2000} />
        </View>
      </Sheet>
    </View>
  );
}

const SHARE = ['team', 'sponsor', 'observer'] as const;

function Document({ page, language, onLanguage }: { page: ChangePage; language: Locale; onLanguage: (l: Locale) => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const c = t.m.money.changes;
  const o = t.m.outgoing;
  const doc = page.document!;
  const [editing, setEditing] = useState(false);
  const [change, setChange] = useState(doc.change);
  const [effects, setEffects] = useState(doc.effects);
  const [sending, setSending] = useState(false);
  const [sentOn, setSentOn] = useState('');
  const [share, setShare] = useState<(typeof SHARE)[number][]>([]);
  const [answering, setAnswering] = useState(false);
  const [outcome, setOutcome] = useState<'signed' | 'declined' | 'withdrawn' | null>(null);
  const [outcomeOn, setOutcomeOn] = useState('');
  const act = (fn: () => Promise<unknown>, done?: string) =>
    fn().then(
      async () => {
        if (done) toast.success(done);
        await refresh();
      },
      (e: unknown) => toast.error(moneyErrorText(t, e)),
    );
  const save = useMutation({
    mutationFn: () => client.changes.editDocument.mutate({ id: doc.id, version: doc.version, change: change.trim(), effects: { scope: effects.scope.trim(), dates: effects.dates.trim(), fee: effects.fee.trim() } }),
    onSuccess: async () => {
      setEditing(false);
      toast.success(t.m.money.budget.saved);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const sent = enteredDay(sentOn, { today: page.today, from: doc.approvedOn });
  const answered = enteredDay(outcomeOn, { today: page.today, from: doc.sentOn });
  const download = async (format: 'docx' | 'pdf') => {
    try {
      await openFileLink((await client.changes.documentLink.mutate({ id: doc.id, format, language })).url);
    } catch (e) {
      // Nothing was to be saved: without a refusal the server names, the file was not prepared, and that is all it says.
      toast.error(errorCode(e) ? moneyErrorText(t, e) : t.m.money.exports.failed);
    }
  };
  const copy = async () => {
    const { text } = await client.changes.documentText.mutate({ id: doc.id, language });
    await Clipboard.setStringAsync(text);
    toast.success(t.m.common.copy);
  };
  const statusLabel = doc.outcome ? c.documentStatuses[doc.outcome] : o.statuses[doc.status];
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <Text variant="headline" level={2} style={{ flex: 1 }}>
          {c.documentTitle}
        </Text>
        <Status tone={doc.status === 'sent' ? 'ink' : doc.status === 'approved' ? 'amber' : 'grey'} label={statusLabel} />
      </View>
      {/* Its signed copy sits beside its frozen copy, once the other side signed it (docs/knowledge-and-archive.md section 6). */}
      {doc.status === 'sent' ? <SignedCopy outgoingId={doc.id} label={`CR-${page.request.number}`} canAttach={doc.outcome === 'signed'} /> : null}
      {doc.gaps.length > 0 && doc.status === 'draft' ? <Notice tone="warning">{interpolate(c.gaps, { list: doc.gaps.map((g) => c.gapWords[g]).join(t.locale === 'ar' ? '، ' : ', ') })}</Notice> : null}
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
        {doc.actions.edit ? <Button label={c.editDocument} icon={PencilSimpleIcon} variant={doc.gaps.length > 0 ? 'primary' : 'secondary'} onPress={() => setEditing(true)} /> : null}
        {doc.actions.approve ? <Button label={o.approve} icon={SealCheckIcon} variant="primary" onPress={() => void act(() => client.changes.approve.mutate({ id: doc.id, version: doc.version }), o.approved)} /> : null}
        {doc.actions.markSent ? <Button label={o.markSent} variant="primary" onPress={() => setSending(true)} /> : null}
        {doc.actions.outcome ? <Button label={c.recordOutcome} variant="primary" onPress={() => setAnswering(true)} /> : null}
        {doc.actions.export ? <Button label={interpolate(c.downloadAs, { format: t.m.money.exports.formats.docx })} icon={DownloadSimpleIcon} variant="secondary" onPress={() => void download('docx')} /> : null}
        {doc.actions.export ? <Button label={interpolate(c.downloadAs, { format: t.m.money.exports.formats.pdf })} icon={DownloadSimpleIcon} variant="secondary" onPress={() => void download('pdf')} /> : null}
        {doc.actions.export ? <Button label={o.copy} icon={CopyIcon} variant="quiet" onPress={() => void copy()} /> : null}
        {doc.actions.reopen ? <Button label={o.reopen} variant="quiet" onPress={() => void act(() => client.changes.reopen.mutate({ id: doc.id, version: doc.version }), o.reopened)} /> : null}
        {doc.actions.cancel ? <Button label={o.cancel} variant="quiet" onPress={() => void act(() => client.changes.cancel.mutate({ id: doc.id, version: doc.version }), o.cancelled)} /> : null}
      </View>
      <Segmented<Locale>
        label={o.documentLanguage}
        value={language}
        onChange={onLanguage}
        segments={[
          { value: 'en', label: t.m.plans.english },
          { value: 'ar', label: t.m.plans.arabic },
        ]}
      />
      <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
        <DocumentBody doc={doc.doc} />
      </Card>
      <Sheet open={editing} onClose={() => setEditing(false)} title={c.editDocument} width={620} footer={<Button label={t.m.money.budget.save} variant="primary" loading={save.isPending} onPress={() => save.mutate()} />}>
        <View style={{ gap: space[4] }}>
          <TextField label={c.changeField} help={c.changeHelp} value={change} onChangeText={setChange} multiline maxLength={4000} />
          <TextField label={c.scopeField} value={effects.scope} onChangeText={(v) => setEffects({ ...effects, scope: v })} multiline maxLength={2000} />
          <TextField label={c.datesField} value={effects.dates} onChangeText={(v) => setEffects({ ...effects, dates: v })} multiline maxLength={2000} />
          <TextField label={c.feeField} help={c.feeHelp} value={effects.fee} onChangeText={(v) => setEffects({ ...effects, fee: v })} maxLength={2000} />
        </View>
      </Sheet>
      <Sheet
        open={sending}
        onClose={() => setSending(false)}
        title={interpolate(o.markSentTitle, { title: doc.doc.title })}
        description={o.markSentBody}
        footer={
          <Button
            label={o.markSent}
            variant="primary"
            disabled={!sent.ok}
            onPress={() =>
              sent.ok &&
              void act(() => client.changes.markSent.mutate({ id: doc.id, version: doc.version, sentOn: sent.day, share }), o.sentSaved).then(() => setSending(false))
            }
          />
        }
      >
        <View style={{ gap: space[4] }}>
          <Notice>{o.nothingSent}</Notice>
          <DateField label={o.sentField} value={sentOn} onChangeText={setSentOn} />
          <View role="group" aria-label={o.shareWith} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
            {SHARE.map((r) => (
              <Chip key={r} role="checkbox" label={o.shareRoles[r]} selected={share.includes(r)} onPress={() => setShare((s) => (s.includes(r) ? s.filter((x) => x !== r) : [...s, r]))} />
            ))}
          </View>
        </View>
      </Sheet>
      <Sheet
        open={answering}
        onClose={() => setAnswering(false)}
        title={c.recordOutcome}
        footer={
          <Button
            label={c.recordOutcome}
            variant="primary"
            disabled={!outcome || !answered.ok}
            onPress={() => outcome && answered.ok && void act(() => client.changes.outcome.mutate({ id: doc.id, version: doc.version, outcome, on: answered.day }), c.outcomeSaved).then(() => setAnswering(false))}
          />
        }
      >
        <View style={{ gap: space[4] }}>
          <RadioGroup<'signed' | 'declined' | 'withdrawn'> label={c.recordOutcome} value={outcome} onChange={setOutcome} options={(['signed', 'declined', 'withdrawn'] as const).map((x) => ({ value: x, label: c.outcomes[x] }))} />
          <DateField label={c.outcomeOn} value={outcomeOn} onChangeText={setOutcomeOn} />
        </View>
      </Sheet>
    </View>
  );
}
