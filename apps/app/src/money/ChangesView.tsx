/**
 * Plan → Scope and quality → Changes (docs/spaces-and-registers.md section 6.5): the change log. It
 * opens on its sentence, "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.",
 * as the title of a bar in parts by status; requests still being assessed are dots on their
 * assessment dates beneath it. Tapping a part lists its requests; tapping a request opens its page.
 * The plain list comes first and the full table is one tap away. The managers only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { changeSentence, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { changeParts, type ChangeStatus } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DateField, EmptyState, ErrorState, Group, GroupRow, PageSkeleton, RadioGroup, Sheet, Status, Table, Text, TextField, useToast, type TableColumn } from '../ui';
import { DownloadSimpleIcon, PlusIcon, TargetIcon } from '../ui/icons';
import { DateLine, PartsBar } from '../visuals';
import { moneyErrorText, useChangeLog, useRefreshMoney, type ChangeItem } from './data';
import { ExportSheet } from './ExportSheet';
import { PeoplePicker } from './PeoplePicker';

/** The parts' roles: neutral throughout, neighbours alternating so they read apart (docs/design-system.md section 14.4). */
const PART_ROLE: Record<ChangeStatus, 'ink' | 'inkMuted'> = {
  assessing: 'inkMuted',
  in_scope: 'ink',
  waiting: 'inkMuted',
  drafted: 'ink',
  sent: 'inkMuted',
  signed: 'ink',
  declined: 'inkMuted',
  withdrawn: 'ink',
};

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
    [
      x.label,
      c.statuses[x.status],
      x.status === 'assessing' && x.assessBy ? interpolate(x.assessBy < log.data!.today ? c.assessByLate : c.assessByLine, { date: day(x.assessBy) }) : interpolate(c.received, { date: day(x.receivedOn) }),
    ].join(' · ');
  const columns: TableColumn<ChangeItem>[] = [
    { key: 'number', label: c.columns.number, width: 70, compare: (a, b) => a.number - b.number, cell: (x) => <Text variant="footnote" weight="600">{x.label}</Text> },
    { key: 'origin', label: c.columns.origin, width: 90, cell: (x) => <Text variant="footnote">{c.origins[x.origin]}</Text> },
    { key: 'request', label: c.columns.request, flex: 3, cell: (x) => <Text variant="footnote" autoDirection numberOfLines={3}>{x.request}</Text> },
    { key: 'from', label: c.columns.from, width: 130, cell: (x) => <Text variant="footnote">{x.from?.name ?? ''}</Text> },
    { key: 'received', label: c.columns.receivedOn, width: 110, cell: (x) => <Text variant="footnote" tabular>{day(x.receivedOn)}</Text> },
    { key: 'assess', label: c.columns.assessBy, width: 150, cell: (x) => <Text variant="footnote" tabular>{x.assessBy ? `${day(x.assessBy)}${x.assessRule?.clause ? ` · ${interpolate(c.clause, { clause: x.assessRule.clause })}` : ''}` : c.noRule}</Text> },
    { key: 'status', label: c.columns.status, width: 150, cell: (x) => <Text variant="footnote">{c.statuses[x.status]}</Text> },
    { key: 'decision', label: c.columns.decision, flex: 2, cell: (x) => <Text variant="footnote" autoDirection>{x.decision?.reason ?? ''}</Text> },
    {
      key: 'effects',
      label: c.columns.effects,
      flex: 2,
      cell: (x) => (
        <Text variant="footnote" autoDirection>
          {x.document ? [x.document.effects.scope, x.document.effects.dates, x.document.effects.fee].filter(Boolean).join(' · ') : ''}
        </Text>
      ),
    },
  ];
  return (
    <View style={{ gap: space[6] }}>
      {items.length === 0 ? (
        <EmptyState icon={TargetIcon} title={c.none} body={c.emptyBody} action={{ label: c.record, onPress: () => onRecordOpen(true) }} />
      ) : (
        <>
          <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
            <View style={{ gap: space[4] }}>
              <Text variant="title2" level={2} testID="changes-sentence">
                {sentence}
              </Text>
              <PartsBar<ChangeStatus>
                title={sentence}
                summary={pluralise(t.locale, c.visualSummary, items.length)}
                selected={part}
                onPart={(k) => setPart(part === k ? null : k)}
                parts={parts.map((p) => ({ key: p.status, count: p.count, role: PART_ROLE[p.status], label: interpolate(c.partLabel, { status: c.statuses[p.status], count: String(p.count) }) }))}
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
                    }))}
                    onOpen={(id) => open(items.find((x) => x.id === id)!)}
                  />
                </View>
              ) : null}
            </View>
          </Card>
          <View style={{ gap: space[3] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
              <Text variant="headline" level={2} style={{ flex: 1 }}>
                {part ? c.statuses[part] : c.logTitle}
              </Text>
              {part ? <Button label={c.showAll} variant="quiet" onPress={() => setPart(null)} /> : null}
              <Button label={table ? c.plainList : c.fullTable} variant="quiet" onPress={() => setTable((v) => !v)} />
              <Button label={t.m.money.exports.download} icon={DownloadSimpleIcon} variant="quiet" onPress={() => setExporting(true)} />
            </View>
            {table ? (
              <Card padding={space[2]}>
                <Table label={c.logTitle} columns={columns} groups={[{ key: 'all', rows: shown }]} rowKey={(x) => x.id} onOpen={open} />
              </Card>
            ) : (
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
            )}
          </View>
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
