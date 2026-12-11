/**
 * Report → Reports → Custom (docs/reports-and-sponsor.md sections 3 and 12.11): the project manager
 * and co-manager ask for a report in words, or choose what it counts with Deputy off, read the result
 * as a table and bars, and save it; everyone on our side of the project opens the saved reports, each
 * run again under their own access. A question about what was sent, "What did we tell Qamar in March
 * 2027?", lists the documents sent with who received them (section 12.10).
 *
 * The Reports screen mounts it as its Custom view: `<CustomReports />`. It reads the project from the
 * session and renders nothing for a role custom reports do not serve.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { ReportQueryDraft } from '@almodeer/domain';
import { interpolate, type RefusalForWords } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { HandWrittenNote, Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, Group, GroupRow, PageSkeleton, Sheet, Skeleton, Spinner, Text, TextField, useToast } from '../ui';
import { ChatCircleIcon, FunnelIcon } from '../ui/icons';
import { useAnswer, useCatalogue, useReadsCustomReports, useRefreshSaved, useRun, useSaved } from './data';
import { QueryForm } from './QueryForm';
import { RefusalCard, ResultView } from './ResultView';
import { describeQuery, type Catalogue } from './words';

/** Where a saved report opens. */
export const savedReportHref = (id: string) => `/report/reports/custom/${id}` as Href;

export function CustomReports() {
  const t = useTheme();
  const reads = useReadsCustomReports();
  const catalogue = useCatalogue();
  if (!reads) return null;
  if (catalogue.isPending) return <PageSkeleton rows={3} />;
  if (!catalogue.data) return <ErrorState onRetry={() => void catalogue.refetch()} detail={catalogue.error?.message} />;
  return (
    <View style={{ gap: space[6] }}>
      <Text variant="body" tone="muted">
        {catalogue.data.canManage ? t.m.customReports.intro : t.m.customReports.introReader}
      </Text>
      {catalogue.data.canManage ? <Builder catalogue={catalogue.data} /> : null}
      <SavedList />
    </View>
  );
}

/** Asking in words, or choosing what the report counts, and the result with a way to save it. */
function Builder({ catalogue }: { catalogue: Catalogue }) {
  const t = useTheme();
  const c = t.m.customReports;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const [request, setRequest] = useState('');
  /** The words the shown report was asked in, kept for saving even after the field changes. */
  const [asked, setAsked] = useState<string | null>(null);
  const [askId, setAskId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReportQueryDraft | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [form, setForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const answer = useAnswer(askId);
  const run = useRun(draft);
  const answered = answer.data?.state === 'answered' ? answer.data : null;

  // Deputy's description becomes the one shown, and the action it came from is kept for saving.
  useEffect(() => {
    if (!answered) return;
    setDraft(answered.draft);
    setActionId(answered.draft ? answered.actionId : null);
  }, [answered]);

  const ask = useMutation({
    mutationFn: (words: string) => client.customReports.ask.mutate({ projectId: project!.id, request: words }),
    onSuccess: (r, words) => {
      setAsked(words);
      setDraft(null);
      setActionId(null);
      setAskId(r.askId);
    },
    onError: () => toast.error(c.ask.failed),
  });
  const working = ask.isPending || answer.data?.state === 'working';
  const failed = answer.data?.state === 'failed';
  const words = request.trim();
  const choose = () => setForm(true);
  // Once an answer arrives, the result, or why the report cannot be made, is brought into view: it is what was asked for.
  const answerRef = useRef<ComponentRef<typeof View> | null>(null);
  const shown = !working && ((answered && !answered.draft) || (draft && run.data)) ? `${askId ?? ''}|${JSON.stringify(draft)}` : null;
  useEffect(() => {
    if (!shown) return;
    const el = answerRef.current as unknown as { style?: { scrollMarginTop?: string }; scrollIntoView?: (o: object) => void } | null;
    if (el?.style) el.style.scrollMarginTop = '64px';
    el?.scrollIntoView?.({ block: 'start', behavior: t.prefs.reduceMotion ? 'auto' : 'smooth' });
  }, [shown, t.prefs.reduceMotion]);

  return (
    <View style={{ gap: space[4] }}>
      {catalogue.deputy ? (
        <Card padding={t.layout === 'phone' ? space[5] : space[6]}>
          <View style={{ gap: space[3] }}>
            <TextField
              label={c.ask.label}
              placeholder={c.ask.placeholder}
              value={request}
              onChangeText={setRequest}
              maxLength={catalogue.questionLimit}
              help={c.ask.hint}
              onSubmitEditing={() => words && !working && ask.mutate(words)}
              returnKeyType="send"
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              <Button label={c.ask.button} variant="primary" icon={ChatCircleIcon} disabled={!words || working} loading={ask.isPending} onPress={() => ask.mutate(words)} />
              <Button label={c.ask.choose} icon={FunnelIcon} onPress={choose} />
            </View>
          </View>
        </Card>
      ) : (
        <Notice action={<Button label={c.ask.choose} variant="primary" icon={FunnelIcon} onPress={choose} />}>{c.ask.deputyOff}</Notice>
      )}

      {working ? (
        <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <Spinner />
          <Text variant="body" tone="muted">
            {c.ask.working}
          </Text>
        </View>
      ) : null}
      {failed && !working ? <Notice tone="warning" action={<Button label={c.ask.choose} size="small" onPress={choose} />}>{c.ask.failed}</Notice> : null}
      <View ref={answerRef} />
      {answered && !working ? (
        <View style={{ gap: space[2] }}>
          {answered.handWritten ? <HandWrittenNote /> : null}
          <Text variant="footnote" tone="muted">
            {interpolate(c.ask.keptDropped, { kept: answered.kept, dropped: answered.dropped })}
          </Text>
        </View>
      ) : null}
      {answered && !answered.draft && !working ? <RefusalCard refusals={answered.refusals as RefusalForWords[]} outdated={false} onChange={choose} /> : null}

      {draft && !working ? (
        run.data ? (
          <View style={{ gap: space[3] }}>
            <ResultView outcome={run.data} query={draft} onChange={choose} />
            {run.data.ok ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={c.save.button} onPress={() => setSaving(true)} />
              </View>
            ) : null}
          </View>
        ) : run.isPending ? (
          <Skeleton height={160} />
        ) : (
          <ErrorState onRetry={() => void run.refetch()} detail={run.error?.message} />
        )
      ) : null}

      <QueryForm
        open={form}
        onClose={() => setForm(false)}
        catalogue={catalogue}
        initial={draft}
        onRun={(next) => {
          setDraft(next);
          setActionId(null);
          setAskId(null);
          setAsked(null);
        }}
      />
      {draft ? (
        <SaveSheet
          open={saving}
          onClose={() => setSaving(false)}
          suggested={asked ?? describeQuery({ m: t.m, locale: t.locale }, draft, Object.fromEntries([...catalogue.parties, ...catalogue.phases, ...catalogue.budgetLines].map((x) => [x.id, x.name])), null)}
          request={asked}
          draft={draft}
          actionId={actionId}
        />
      ) : null}
    </View>
  );
}

/** Saving the report shown, with a name; it then opens for everyone on our side of the project. */
function SaveSheet({ open, onClose, suggested, request, draft, actionId }: { open: boolean; onClose: () => void; suggested: string; request: string | null; draft: ReportQueryDraft; actionId: string | null }) {
  const t = useTheme();
  const s = t.m.customReports.save;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshSaved();
  const [name, setName] = useState(suggested.slice(0, 200));
  useEffect(() => {
    if (open) setName(suggested.slice(0, 200));
  }, [open, suggested]);
  const save = useMutation({
    mutationFn: () => client.customReports.save.mutate({ projectId: project!.id, name: name.trim(), request, query: draft, actionId }),
    onSuccess: async () => {
      await refresh();
      toast.success(s.saved);
      onClose();
    },
    onError: () => toast.error(s.notSaved),
  });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={s.title}
      footer={<Button label={s.button} variant="primary" block={t.layout === 'phone'} disabled={!name.trim()} loading={save.isPending} onPress={() => save.mutate()} />}
    >
      <TextField label={s.name} value={name} onChangeText={setName} maxLength={200} />
    </Sheet>
  );
}

/** The saved reports, for everyone on our side; each opens on its own page, run again. */
function SavedList() {
  const t = useTheme();
  const c = t.m.customReports.saved;
  const saved = useSaved();
  const router = useRouter();
  if (saved.isPending) return <Skeleton height={88} />;
  if (!saved.data) return <ErrorState onRetry={() => void saved.refetch()} detail={saved.error?.message} />;
  const list = saved.data.reports;
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="title2" level={2}>
        {c.title}
      </Text>
      {list.length === 0 ? (
        <Text variant="body" tone="muted">
          {saved.data.canManage ? c.none : c.noneReader}
        </Text>
      ) : (
        <Group label={c.title}>
          {list.map((r) => (
            <GroupRow key={r.id} title={r.name} subtitle={interpolate(c.by, { name: r.owner })} onPress={() => router.push(savedReportHref(r.id))} />
          ))}
        </Group>
      )}
    </View>
  );
}
