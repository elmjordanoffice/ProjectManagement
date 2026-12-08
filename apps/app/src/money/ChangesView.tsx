/**
 * Plan → Scope and quality → Changes (docs/spaces-and-registers.md section 6.5): the change log. It
 * opens on its sentence, "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.",
 * as the title of a bar in parts by status; requests still being assessed are dots on their
 * assessment dates beneath it. Tapping a part lists its requests; tapping a request opens its page.
 * The plain list follows, and the full table and the export are the pills under the visual. The managers only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { changeSentence, detailLine, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { changeParts, type ChangeStatus } from '@almodeer/domain';
import { CHANGE_PART_ROLE } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { AnswerCard } from '../registers/Page';
import { FullTable, type FullColumn } from '../registers/FullTable';
import { Button, DateField, EmptyState, ErrorState, Group, GroupRow, PageSkeleton, RadioGroup, Sheet, Status, Text, TextField, useToast } from '../ui';
import { PlusIcon, TargetIcon } from '../ui/icons';
import { DateLine, PartsBar } from '../visuals';
import { moneyErrorText, useChangeLog, useRefreshMoney, type ChangeItem } from './data';
import { ExportSheet } from './ExportSheet';
import { PeoplePicker } from './PeoplePicker';

export function ChangesView({ recordOpen, onRecordOpen }: { recordOpen: boolean; onRecordOpen: (open: boolean) => void }) {
  const t = useTheme();
  const router = useRouter();
  const log = useChangeLog();
  const client = useTRPCClient();
  const { project } = useSession();
  const c = t.m.money.changes;
  const [part, setPart] = useState<ChangeStatus | null>(null);
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  if (log.isPending) return <PageSkeleton rows={3} />;
  if (!log.data) return <ErrorState message={moneyErrorText(t, log.error)} onRetry={() => void log.refetch()} />;
  const items = log.data.log;
  const statuses = items.map((x) => x.status);
  const parts = changeParts(statuses);
  const sentence = changeSentence(t.locale, parts);
  const shown = part ? items.filter((x) => x.status === part) : items;
  const assessing = items.filter((x) => x.status === 'assessing' && x.assessBy);
  const day = (iso: string | null) => (iso ? formatDate(t.locale, iso, 'medium') : '');
  const open = (x: ChangeItem) => router.push(`/plan/scope/changes/${x.id}` as Href);
  const line = (x: ChangeItem) =>
    detailLine(t.locale, [
      x.label,
      c.statuses[x.status],
      x.status === 'assessing' && x.assessBy ? interpolate(x.assessBy < log.data!.today ? c.assessByLate : c.assessByLine, { date: day(x.assessBy) }) : interpolate(c.received, { date: day(x.receivedOn) }),
    ]);
  const columns: FullColumn<ChangeItem>[] = [
    { key: 'number', label: c.columns.number, text: (x) => x.label, compare: (a, b) => a.number - b.number, width: 70 },
    { key: 'origin', label: c.columns.origin, text: (x) => c.origins[x.origin], width: 90 },
    { key: 'request', label: c.columns.request, text: (x) => x.request },
    { key: 'from', label: c.columns.from, text: (x) => x.from?.name ?? '', width: 130 },
    { key: 'received', label: c.columns.receivedOn, text: (x) => day(x.receivedOn), compare: (a, b) => a.receivedOn.localeCompare(b.receivedOn), width: 110 },
    {
      key: 'assess',
      label: c.columns.assessBy,
      text: (x) => (x.assessBy ? detailLine(t.locale, [day(x.assessBy), x.assessRule?.clause ? interpolate(c.clause, { clause: x.assessRule.clause }) : null]) : c.noRule),
      late: (x) => x.status === 'assessing' && !!x.assessBy && x.assessBy < log.data!.today,
      width: 150,
    },
    { key: 'status', label: c.columns.status, text: (x) => c.statuses[x.status], width: 150 },
    { key: 'decision', label: c.columns.decision, text: (x) => x.decision?.reason ?? '' },
    { key: 'effects', label: c.columns.effects, text: (x) => (x.document ? detailLine(t.locale, [x.document.effects.scope, x.document.effects.dates, x.document.effects.fee]) : '') },
  ];
  return (
    <View style={{ gap: space[4] }}>
      {items.length === 0 ? (
        <EmptyState icon={TargetIcon} title={c.none} body={c.emptyBody} action={{ label: c.record, onPress: () => onRecordOpen(true) }} />
      ) : (
        <>
          <AnswerCard sentence={sentence} sentenceTestID="changes-sentence" onTable={() => setTable(true)} onExport={() => setExporting(true)}>
            <PartsBar<ChangeStatus>
              title={sentence}
              summary={pluralise(t.locale, c.visualSummary, items.length)}
              selected={part}
              onPart={(k) => setPart(part === k ? null : k)}
              parts={parts.map((p) => ({ key: p.status, count: p.count, role: CHANGE_PART_ROLE[p.status], label: interpolate(c.partLabel, { status: c.statuses[p.status], count: String(p.count) }) }))}
            />
            {assessing.length > 0 ? (
              <View style={{ gap: space[2] }}>
                <Text variant="footnote" weight="600">
                  {c.assessingTitle}
                </Text>
                <DateLine
                  today={log.data.today}
                  title={c.assessingTitle}
                  summary={pluralise(t.locale, t.m.money.decisions.lineSummary, assessing.length)}
                  marks={assessing.map((x) => ({
                    id: x.id,
                    on: x.assessBy!,
                    filled: false,
                    late: x.assessBy! < log.data!.today,
                    label: interpolate(x.assessBy! < log.data!.today ? c.dotLabelLate : c.dotLabel, { label: x.label, date: day(x.assessBy) }),
                    short: x.label,
                  }))}
                  onOpen={(id) => open(items.find((x) => x.id === id)!)}
                />
              </View>
            ) : null}
          </AnswerCard>
          {part ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
              <Text variant="headline" level={2} style={{ flex: 1 }}>
                {c.statuses[part]}
              </Text>
              <Button label={c.showAll} variant="quiet" onPress={() => setPart(null)} />
            </View>
          ) : null}
          <Group label={c.logTitle}>
            {shown.map((x) => {
              const late = x.status === 'assessing' && !!x.assessBy && x.assessBy < log.data!.today;
              return (
                <GroupRow
                  key={x.id}
                  title={x.request}
                  subtitle={line(x)}
                  trailing={late ? <Status tone="red" label={t.m.money.decisions.late} /> : undefined}
                  description={late ? t.m.money.decisions.late : undefined}
                  href={`/plan/scope/changes/${x.id}`}
                />
              );
            })}
          </Group>
          <FullTable
            open={table}
            onClose={() => setTable(false)}
            title={interpolate(t.m.registerPages.fullTableOf, { name: c.logTitle })}
            columns={columns}
            rows={shown}
            rowKey={(x) => x.id}
            onRow={(x) => (setTable(false), open(x))}
          />
        </>
      )}
      <RecordRequestSheet open={recordOpen} onClose={() => onRecordOpen(false)} />
      <ExportSheet open={exporting} onClose={() => setExporting(false)} title={c.exportTitle} link={(format, language) => client.changes.exportLink.mutate({ projectId: project!.id, format, language })} />
    </View>
  );
}

/** "Record a client request": the request as received, the day it came and who sent it. Code sets the date to assess it by. */
export function RecordRequestSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const router = useRouter();
  const { project } = useSession();
  const c = t.m.money.changes;
  const [request, setRequest] = useState('');
  const [received, setReceived] = useState('');
  const [from, setFrom] = useState<string[]>([]);
  const [origin, setOrigin] = useState<'client' | 'our_side'>('client');
  const day = parseDay(received);
  const valid = request.trim().length > 0 && !!day;
  const save = useMutation({
    mutationFn: () => client.changes.record.mutate({ projectId: project!.id, request: request.trim(), receivedOn: day!, fromPersonId: from[0] ?? null, origin, language: t.locale }),
    onSuccess: async (r) => {
      await refresh();
      toast.success(interpolate(c.recorded, { label: `CR${r.number}` }));
      setRequest('');
      setReceived('');
      setFrom([]);
      onClose();
      router.push(`/plan/scope/changes/${r.id}` as Href);
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <Sheet open={open} onClose={onClose} title={c.recordTitle} width={620} footer={<Button label={c.record} icon={PlusIcon} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />}>
      <View style={{ gap: space[4] }}>
        <TextField label={c.requestField} help={c.requestHelp} value={request} onChangeText={setRequest} multiline maxLength={4000} />
        <DateField label={c.receivedField} value={received} onChangeText={setReceived} />
        <RadioGroup<'client' | 'our_side'>
          label={c.originField}
          value={origin}
          onChange={setOrigin}
          options={[
            { value: 'client', label: c.origins.client },
            { value: 'our_side', label: c.origins.our_side },
          ]}
        />
        <PeoplePicker label={c.fromField} value={from} onChange={(ids) => setFrom(ids.slice(-1))} />
      </View>
    </Sheet>
  );
}
