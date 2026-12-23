/**
 * What every register page shares (docs/spaces-and-registers.md section 6): the page's title with the
 * register's full name, its views as a segmented control and, on the RAID log, its filters as chips
 * right under it; the card whose title is the sentence that states the answer, with the visual and,
 * one tap away, the full table and the export; the plain list, each row in words with what needs
 * attention first; and, for the managers, the drafts to confirm and the changes proposed.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { detailLine, pluralise, type Messages } from '@almodeer/i18n';
import type { RegisterTable } from '@almodeer/domain';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { VisualCard } from '../overview/TodayVisuals';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ConfirmDialog, DeputyStone, Group, GroupRow, Icon, PageHeader, Press, Segmented, Sheet, Tag, Text, TextField, useToast, type MainAction } from '../ui';
import { CheckIcon, DownloadSimpleIcon, ListBulletsIcon } from '../ui/icons';
import { useDraftingState, useRefreshRegisters } from './data';
import type { RaidFilter, RegisterView } from './views';

/** A register page's frame: its title, the register's name as its eyebrow, its views and, where given, the RAID log's filters. */
export function RegisterShell({
  title,
  register,
  views,
  view,
  onView,
  filters,
  main,
  action,
  children,
}: {
  title: string;
  /** The register's full name, which the page, its export and search call it by. */
  register: string;
  views: { value: RegisterView; label: string }[];
  view: RegisterView;
  onView: (view: RegisterView) => void;
  filters?: { offered: RaidFilter[]; value: RaidFilter | null; onChange: (filter: RaidFilter | null) => void } | null;
  main?: MainAction;
  /** A quiet action beside the title, such as the decision log's export. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      {/* The register's name sits under the title, unless the views already show it as the one chosen. */}
      <PageHeader compact title={title} fact={views.length > 1 && views.find((v) => v.value === view)?.label === register ? undefined : register} main={main} action={action} />
      {views.length > 1 || (filters && filters.offered.length > 0) ? (
        <View style={{ gap: space[2], marginTop: -space[4] }}>
          {views.length > 1 ? <Segmented label={t.m.registerPages.viewsLabel} value={view} segments={views} onChange={onView} views /> : null}
          {filters && filters.offered.length > 0 ? <FilterChips {...filters} /> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/**
 * The RAID log's filters: All, then the issue, assumption and dependency logs the person may read,
 * as chips that wrap rather than scroll, so they show on a 390-wide phone (section 3.7).
 */
function FilterChips({ offered, value, onChange }: { offered: RaidFilter[]; value: RaidFilter | null; onChange: (filter: RaidFilter | null) => void }) {
  const t = useTheme();
  const f = t.m.registerPages.filters;
  const chips: { value: RaidFilter | null; label: string }[] = [{ value: null, label: f.all }, ...offered.map((o) => ({ value: o, label: f[o] }))];
  return (
    <View role="radiogroup" aria-label={f.label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      {chips.map((c) => {
        const on = c.value === value;
        const ink = on ? t.c.onButton : t.c.ink;
        return (
          <Press
            key={c.value ?? 'all'}
            role="radio"
            aria-checked={on}
            aria-label={c.label}
            onPress={() => onChange(c.value)}
            style={({ hovered }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              minHeight: 44,
              paddingHorizontal: space[3],
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: on ? t.c.button : t.c.line,
              backgroundColor: on ? t.c.button : hovered ? t.c.fill : 'transparent',
            })}
          >
            {on ? <Icon icon={CheckIcon} size={12} color={ink} /> : null}
            <Text variant="footnote" weight={on ? '600' : '500'} style={{ color: ink }} numberOfLines={1}>
              {c.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

/**
 * The answer: a card titled with the page's sentence, holding the visual and anything said under it;
 * then the full table and the export, one tap away, as the same pair of grey pills on every register
 * (docs/spaces-and-registers.md section 6).
 */
export function AnswerCard({
  sentence,
  note,
  children,
  onTable,
  onExport,
  testID,
  sentenceTestID,
}: {
  sentence: string;
  note?: string;
  children?: ReactNode;
  /** Opens the full table; left out while there is nothing to tabulate. */
  onTable?: () => void;
  /** Opens the export; left out while the register is empty, so nothing empty is offered. */
  onExport?: () => void;
  testID?: string;
  sentenceTestID?: string;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: space[3] }}>
      <VisualCard title={sentence} note={note} testID={testID} titleTestID={sentenceTestID}>
        {children}
      </VisualCard>
      {onTable || onExport ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {onTable ? <Button label={t.m.registerPages.fullTable} icon={ListBulletsIcon} size="small" onPress={onTable} /> : null}
          {onExport ? <Button label={t.m.registerPages.export} icon={DownloadSimpleIcon} size="small" onPress={onExport} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export interface ListRow {
  id: string;
  title: string;
  subtitle: string | null;
  /** Words at the row's end, such as "Past its date"; read after the title too. */
  flag?: string | null;
  /** How many lines the secondary line may take, for one that holds a line of its own (a lesson's note of how its cost was worked out). */
  subtitleLines?: number;
}

/** The plain list: each row in words, opening its sheet. With no row it is not drawn: the answer card says what will appear and how. */
export function RowsGroup({ title, label, rows, onOpen }: { title?: string; label: string; rows: ListRow[]; onOpen: (id: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <Group title={title} label={label}>
      {rows.map((r) => (
        <GroupRow key={r.id} title={r.title} subtitle={r.subtitle} subtitleLines={r.subtitleLines} trailing={r.flag ? <Tag label={r.flag} /> : undefined} description={r.flag ?? undefined} onPress={() => onOpen(r.id)} />
      ))}
    </Group>
  );
}

export interface DraftRow {
  id: string;
  version: number;
  title: string;
  subtitle: string | null;
  /** Deputy wrote it: its edge marks it (design-system section 6.3); code composed it otherwise. */
  byDeputy: boolean;
}

/**
 * "Drafts to confirm", the managers' alone: each draft opens its sheet, where it is confirmed or set
 * aside; "Confirm all" lists them in a sheet first. The count is work for the managers, never a fact
 * about the project (section 2).
 */
export function DraftsGroup({ table, drafts, onOpen }: { table: RegisterTable; drafts: DraftRow[]; onOpen: (id: string) => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const [asking, setAsking] = useState(false);
  const d = t.m.registerPages.drafts;
  // Deputy's drafts in the end-to-end tests are hand-written answers, and say so wherever they appear (section 15).
  const state = useDraftingState();
  const handWritten = state.data?.visible === true && state.data.deputy.handWritten;
  const all = useMutation(
    trpc.registers.confirmAll.mutationOptions({
      onSuccess: async ({ confirmed }) => {
        setAsking(false);
        await refresh();
        toast.success(pluralise(t.locale, d.allConfirmed, confirmed));
      },
      onError: () => toast.error(t.m.registerPages.form.changedElsewhere),
    }),
  );
  if (drafts.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3], paddingHorizontal: space[4] }}>
        <Text variant="footnote" tone="muted" level={2}>
          {`${d.title} · ${pluralise(t.locale, d.count, drafts.length)}`}
        </Text>
        <Button label={d.confirmAll} size="small" onPress={() => setAsking(true)} />
      </View>
      <Group label={d.title}>
        {drafts.map((r) => (
          <GroupRow
            key={r.id}
            title={r.title}
            subtitle={detailLine(t.locale, [r.byDeputy ? d.byDeputy : d.byCode, r.byDeputy && handWritten ? t.m.drafting.handWritten : null, r.subtitle])}
            leading={r.byDeputy ? <DeputyStone size={14} /> : undefined}
            onPress={() => onOpen(r.id)}
          />
        ))}
      </Group>
      <ConfirmDialog
        open={asking}
        title={d.confirmAllTitle}
        body={`${pluralise(t.locale, d.confirmAllBody, drafts.length)}\n\n${drafts.map((r) => `• ${r.title}`).join('\n')}`}
        confirmLabel={d.confirmAll}
        busy={all.isPending}
        onConfirm={() => all.mutate({ table, rows: drafts.map((r) => ({ id: r.id, version: r.version })) })}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}

/** Where a proposal came from, in words. */
export function proposalOrigin(m: Messages, origin: 'deputy' | 'code' | 'plan'): string {
  return { deputy: m.registerPages.proposals.fromDeputy, code: m.registerPages.proposals.fromCode, plan: m.registerPages.proposals.fromPlan }[origin];
}

/**
 * Asks for the reason a confirmed row is set aside (1 to 500 characters), saying what setting aside
 * does, before anything is changed (section 8).
 */
export function ReasonSheet({
  open,
  title,
  body,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [reason, setReason] = useState('');
  const ready = reason.trim().length > 0;
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={title}
      description={body}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onCancel} block={phone} />
          <Button label={confirmLabel} variant="destructive" disabled={!ready} loading={busy} block={phone} onPress={() => ready && onConfirm(reason.trim())} />
        </>
      }
    >
      <TextField label={t.m.registerPages.sheet.reason} value={reason} onChangeText={setReason} maxLength={500} multiline />
    </Sheet>
  );
}

/** A draft of a register row that has no sheet of its own, such as a quality check or a letter: confirmed or set aside here. */
export function DraftSheet({ table, row, onClose }: { table: RegisterTable; row: DraftRow; onClose: () => void }) {
  const t = useTheme();
  const d = t.m.registerPages.drafts;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const phone = t.layout === 'phone';
  const done = (words: string) => async () => {
    await refresh();
    toast.success(words);
    onClose();
  };
  const failed = () => toast.error(t.m.registerPages.form.changedElsewhere);
  const confirm = useMutation(trpc.registers.confirm.mutationOptions({ onSuccess: done(d.confirmed), onError: failed }));
  const aside = useMutation(trpc.registers.setAside.mutationOptions({ onSuccess: done(d.setAsideDone), onError: failed }));
  return (
    <Sheet
      open
      onClose={onClose}
      title={row.title}
      description={detailLine(t.locale, [row.byDeputy ? d.byDeputy : d.byCode, row.subtitle])}
      width={480}
      footer={
        <>
          <Button label={d.setAside} variant="quiet" block={phone} loading={aside.isPending} onPress={() => aside.mutate({ table, id: row.id, version: row.version, reason: null })} />
          <Button label={d.confirm} variant="inverse" block={phone} loading={confirm.isPending} onPress={() => confirm.mutate({ table, id: row.id, version: row.version })} />
        </>
      }
    />
  );
}
