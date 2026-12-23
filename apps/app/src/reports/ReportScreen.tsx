/**
 * A report's page, /report/reports/[id] (docs/reports-and-sponsor.md sections 12.1 to 12.5 and 12.8):
 * the report as code composed it, block by block, each block's figures with where each came from;
 * Deputy's words around them, or the managers'; and what the person may do with it now.
 *
 * - Every figure opens its source: a milestone its task, the status its reasons, the budget the
 *   budget summary, a register entry its register.
 * - A figure a manager changed shows "Edited by hand" with the value Almodeer computed beside it.
 * - What the report's audience gets only on purpose is flagged at once, with the reason, and listed
 *   again in the approval dialog, where the project manager approves only by ticking "Include these
 *   on purpose".
 * - Only the project manager approves, reopens and cancels. Approving is the page's one main action,
 *   in the phone's bar and in the header's corner on wider screens. Export, the live link and "Mark
 *   as sent" join the actions once the approval matches (`actions.deliver`). Cancelling the report
 *   and removing a block are destructive: each sits in a "⋯" menu, in red, and asks to be confirmed.
 * - On a phone the report comes first, under its language, and what else may be done with it follows.
 * - Signed-in readers who may read a sent report open its live view: today's data, under their own
 *   access, with the banner that says so.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { audienceName, formatDate, interpolate, keptDroppedText, type Locale, type Messages, pluralise, reportKindName } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { HandWrittenNote, Notice } from '../plans/Bits';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, DeputyStone, ErrorState, Icon, MoreActions, PageBack, PageHeader, PageSkeleton, Press, Segmented, Sheet, Status, Text, domProps, useToast } from '../ui';
import { ArrowsClockwiseIcon, CheckSquareIcon, PencilSimpleIcon, PlusIcon, SealCheckIcon, SquareIcon, TrashIcon } from '../ui/icons';
import { CommentThread } from '../status/Comments';
import { ReportChart } from './delivery/ReportChart';
import { ReportDeliveryActions } from './delivery/ReportDeliveryActions';
import { reportsErrorText, useRefreshReports, useReport, useReportLive, type LaidBlock, type LaidFigure, type LaidReport, type ManagedReport, type ReportWords } from './data';
import { FigureSheet, WordsSheet } from './EditSheets';
import { ClientParts } from './ClientParts';
import { flaggedList, sourceTarget } from './figures';
import { OUTGOING_STATUS_TONE } from '../ui/statusColours';

const day = (locale: 'en' | 'ar', iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

type Opener = (source: LaidFigure['source'] | null) => void;

/** What a reader may open from a report: everything for the managers, a task for those who read the Schedule, nothing for anyone else. */
type Reach = 'all' | 'tasks' | 'none';

/** Opens a figure's or a line's source where the reader may see it. */
/** A block's name: step 3c's, or one of work in sprints (docs/delivery-and-agile.md section 17.5). */
function blockName(m: Messages, key: string): string {
  return key in m.agile.reports.blocks ? m.agile.reports.blocks[key as keyof Messages['agile']['reports']['blocks']] : m.reports.blocks[key as keyof Messages['reports']['blocks']];
}

function useOpener(block: LaidBlock | undefined, onReasons: () => void, reach: Reach): Opener {
  const router = useRouter();
  const tasks = useTaskSheet();
  return (source) => {
    const target = sourceTarget(source as never);
    if (!target || reach === 'none' || (reach === 'tasks' && target.kind !== 'task')) return;
    if (target.kind === 'task') tasks.open(target.taskId);
    else if (target.kind === 'reasons') {
      if (block?.key === 'status' || block === undefined) onReasons();
    } else router.push(target.href as Href);
  };
}

/** Words of the report itself, in its language and direction, whatever the interface's. */
const inReport = (language: Locale) => domProps({ lang: language, dir: language === 'ar' ? 'rtl' : 'ltr' });

function FigureRow({ f, language, open, onEdit }: { f: LaidFigure; language: Locale; open: Opener | null; onEdit: (() => void) | null }) {
  const t = useTheme();
  const w = t.m.reports.report;
  const opens = open !== null && sourceTarget(f.source as never) !== null;
  const figure = (
    <View style={{ flex: 1, minWidth: 0, flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: t.layout === 'phone' ? 0 : space[3], alignItems: t.layout === 'phone' ? 'flex-start' : 'baseline' }}>
      {/* The space after the label keeps it apart from the value for whoever reads the text without its layout, as a check of a link's name does. */}
      <Text variant="footnote" tone="muted" lang={language} style={t.layout === 'phone' ? undefined : { flex: 2 }}>
        {f.label}{' '}
      </Text>
      <Text variant="body" weight="500" tabular lang={language} style={t.layout === 'phone' ? undefined : { flex: 1 }}>
        {f.value}
      </Text>
    </View>
  );
  return (
    <View role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[2], borderTopWidth: 1, borderTopColor: t.c.line }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {opens ? (
          // The link's name holds the label and value as they read, so a person who speaks them reaches it.
          <Press
            role="link"
            aria-label={interpolate(w.openSource, { label: `${f.label} ${f.value}` })}
            onPress={() => open!(f.source)}
            ring="inner"
            style={({ hovered }) => ({ flexDirection: 'row', minHeight: t.touch ? 44 : 32, alignItems: 'center', borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
          >
            {figure}
          </Press>
        ) : (
          figure
        )}
        {f.edited ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
            <Status tone="grey" label={w.editedByHand} />
            <Text variant="caption" tone="muted">
              {interpolate(w.editedBy, { name: f.edited.by ?? '', value: f.computedText })}
            </Text>
          </View>
        ) : null}
      </View>
      {onEdit ? <Button label={w.edit} aria-label={interpolate(w.editTitle, { label: f.label })} size="small" variant="quiet" icon={PencilSimpleIcon} onPress={onEdit} /> : null}
    </View>
  );
}

/**
 * A "⋯" button whose menu holds one destructive action, in red, which asks to be confirmed before it
 * is done (docs/design-system.md section 8.2).
 */
function MoreMenu({ label, item, confirm, busy, onConfirm }: { label: string; item: string; confirm: { title: string; body: string; label: string }; busy?: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <MoreActions label={label} actions={[{ key: 'remove', label: item, icon: TrashIcon, destructive: true, onPress: () => setAsking(true) }]} />
      <ConfirmDialog
        open={asking}
        title={confirm.title}
        body={confirm.body}
        confirmLabel={confirm.label}
        destructive
        busy={busy}
        onConfirm={() => {
          setAsking(false);
          onConfirm();
        }}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

function BlockCard({
  block,
  language,
  open,
  flagReason,
  onEditFigure,
  onRemove,
  notes = null,
  children,
}: {
  block: LaidBlock;
  language: Locale;
  open: Opener | null;
  flagReason: string | null;
  onEditFigure: ((f: LaidFigure) => void) | null;
  onRemove: (() => void) | null;
  /** What the managers read beside a draft and its readers never do. */
  notes?: { language: Locale; lines: readonly string[] } | null;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const w = t.m.reports.report;
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[6]}>
      <View style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Text variant="headline" level={2} style={{ flexShrink: 1 }}>
            {block.heading}
          </Text>
          {block.flag ? <Status tone="amber" label={w.flagged} /> : null}
          <View style={{ flex: 1 }} />
          {onRemove ? <MoreMenu label={interpolate(w.blockMore, { block: block.heading })} item={w.removeBlock} confirm={{ title: interpolate(w.removeBlockTitle, { block: block.heading }), body: w.removeBlockBody, label: w.removeBlockConfirm }} onConfirm={onRemove} /> : null}
        </View>
        {block.flag && flagReason ? (
          <Text variant="footnote" tone="muted">
            {flagReason}
          </Text>
        ) : null}
        {children}
        {block.lines.length > 0 ? (
          <View role="list" style={{ gap: space[2] }}>
            {block.lines.map((line, i) => {
              const target = open && line.source ? sourceTarget(line.source as never) : null;
              const text = (
                <Text variant="body" lang={language} selectable>
                  {line.text}
                </Text>
              );
              return (
                <View key={i} role="listitem" style={{ gap: space[1] }}>
                  {target ? (
                    <Press role="link" onPress={() => open!(line.source)} ring="inner" style={({ hovered }) => ({ borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}>
                      {text}
                    </Press>
                  ) : (
                    text
                  )}
                  {line.flagged ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
                      <Status tone="amber" label={w.flagged} />
                      {flagReason ? (
                        <Text variant="caption" tone="muted">
                          {flagReason}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}
        {block.empty ? (
          <Text variant="body" tone="muted">
            {block.empty}
          </Text>
        ) : null}
        {[...(block.chart ? [block.chart] : []), ...(block.moreCharts ?? [])].map((chart, i) => (
          <ReportChart key={i} chart={chart} lang={language} />
        ))}
        {notes ? (
          <View {...inReport(notes.language)}>
            <Notice>{notes.lines.join(' ')}</Notice>
          </View>
        ) : null}
        {block.figures.length > 0 ? (
          <View style={{ gap: space[1], marginTop: space[2] }}>
            <Text variant="footnote" weight="600">
              {w.figures}
            </Text>
            <View role="list" aria-label={interpolate(w.figuresLabel, { block: block.heading })}>
              {block.figures.map((f) => (
                <FigureRow key={f.key} f={f} language={language} open={open} onEdit={onEditFigure && f.editable ? () => onEditFigure(f) : null} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/** Who wrote a part of the words: Deputy, edited by a manager, or added by one. */
function WordMark({ origin, by }: { origin: 'deputy' | 'edited' | 'added'; by: string | null }) {
  const t = useTheme();
  const w = t.m.reports.report;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      {origin === 'deputy' ? <DeputyStone size={10} /> : null}
      <Text variant="caption" tone="muted">
        {origin === 'deputy' ? w.draftedByDeputy : interpolate(origin === 'edited' ? w.editedWords : w.addedBy, { name: by ?? '' })}
      </Text>
    </View>
  );
}

const noWords = (words: ReportWords | null) => !words || (!words.summary && words.points.length === 0);

function SummaryCard({
  words,
  language,
  page,
  onEdit,
  onDraft,
  drafting,
}: {
  words: (ReportWords & { stale: boolean }) | null;
  language: Locale;
  page: ManagedReport | null;
  onEdit: (() => void) | null;
  onDraft: (() => void) | null;
  drafting: boolean;
}) {
  const t = useTheme();
  const w = t.m.reports.report;
  const empty = noWords(words);
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[6]}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {t.m.reports.blocks.summary}
        </Text>
        {drafting ? <Notice tone="deputy" busy>{w.drafting}</Notice> : null}
        {words?.handWritten ? <HandWrittenNote /> : null}
        {empty ? (
          <Text variant="body" tone="muted">
            {page?.deputy ? w.summaryEmpty : w.summaryEmptyNoDeputy}
          </Text>
        ) : (
          <>
            {words!.summary ? (
              <View style={{ gap: space[1] }}>
                <Text variant="body" lang={language} selectable>
                  {words!.summary.text}
                </Text>
                {words!.summary.origin ? <WordMark origin={words!.summary.origin} by={words!.summary.by} /> : null}
              </View>
            ) : null}
            {words!.points.length > 0 ? (
              <View role="list" aria-label={w.points} style={{ gap: space[2] }}>
                {words!.points.map((p, i) => (
                  <View key={i} role="listitem" style={{ gap: space[1] }}>
                    <Text variant="body" lang={language} selectable>
                      {`• ${p.text}`}
                    </Text>
                    {p.origin ? <WordMark origin={p.origin} by={p.by} /> : null}
                  </View>
                ))}
              </View>
            ) : null}
            {words!.kept + words!.dropped > 0 ? (
              <Text variant="caption" tone="muted">
                {keptDroppedText(t.locale, words!.kept, words!.dropped)}
              </Text>
            ) : null}
          </>
        )}
        {words?.stale && onDraft ? <Notice action={<Button label={w.draftAgain} size="small" onPress={onDraft} />}>{w.draftAgainHelp}</Notice> : null}
        {onEdit || (onDraft && empty) ? (
          <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
            {onEdit ? <Button label={empty ? w.writeSummary : w.editSummary} size="small" icon={PencilSimpleIcon} onPress={onEdit} /> : null}
            {onDraft && empty && !drafting ? <Button label={w.draftWords} size="small" onPress={onDraft} /> : null}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/** The status's reasons, which its figures open (section 12.3: "the status opens its reasons"). */
function ReasonsSheet({ block, language, onClose }: { block: LaidBlock; language: Locale; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reports.report;
  const word = block.figures.find((f) => f.key === 'status.word');
  return (
    <Sheet open onClose={onClose} title={word ? interpolate(w.statusReasonsTitle, { status: word.value }) : w.statusReasons} width={560}>
      <View role="list" style={{ gap: space[2] }} {...inReport(language)}>
        {block.lines.map((line, i) => (
          <Text key={i} role="listitem" variant="body" lang={language}>
            {line.text}
          </Text>
        ))}
      </View>
    </Sheet>
  );
}

/** The approval dialog (section 12.5): every flagged item listed, and approval only with "Include these on purpose" ticked. */
function ApprovalSheet({ page, laid, onClose }: { page: ManagedReport; laid: LaidReport; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reports.approval;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const phone = t.layout === 'phone';
  const flagged = flaggedList(laid.blocks, page.flagged);
  const [ticked, setTicked] = useState(false);
  const approve = useMutation({
    mutationFn: () => client.reports.approve.mutate({ id: page.id, version: page.version, includeOnPurpose: ticked }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  const reason = page.flagged.reason ? t.m.reporting.flags[page.flagged.reason] : null;
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={w.body}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.confirm} icon={SealCheckIcon} variant="primary" disabled={flagged.length > 0 && !ticked} loading={approve.isPending} block={phone} onPress={() => approve.mutate()} />
        </>
      }
    >
      {flagged.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <Text variant="headline" level={3}>
            {w.flaggedTitle}
          </Text>
          {reason ? (
            <Text variant="footnote" tone="muted">
              {reason}
            </Text>
          ) : null}
          <View role="list" style={{ gap: space[2] }}>
            {flagged.map((f) => (
              <View key={f.id} role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
                <Status tone="amber" label={t.m.reports.report.flagged} />
                <View style={{ flex: 1 }} {...inReport(laid.language)}>
                  <Text variant="body" lang={laid.language}>
                    {f.text}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <Press
            role="checkbox"
            aria-checked={ticked}
            onPress={() => setTicked((v) => !v)}
            ring="inner"
            style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: t.touch ? 44 : 36, paddingHorizontal: space[2], borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
          >
            <Icon icon={ticked ? CheckSquareIcon : SquareIcon} size={22} color={ticked ? t.c.ink : t.c.inkMuted} />
            <Text variant="body" weight="600">
              {w.includeOnPurpose}
            </Text>
          </Press>
          <Text variant="caption" tone="muted">
            {ticked ? w.includeHelp : w.needsTick}
          </Text>
        </View>
      ) : null}
    </Sheet>
  );
}

/** What can be added to a draft: the blocks its audience may get, flagged where they are, and register entries, flagged when internal. */
function AddSheet({ page, onClose }: { page: ManagedReport; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reports.report;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const done = { onSuccess: async () => (await refresh(), onClose()), onError: (e: unknown) => toast.error(reportsErrorText(t, e)) };
  const addBlock = useMutation({ mutationFn: (key: ManagedReport['addable'][number]['key']) => client.reports.setBlocks.mutate({ id: page.id, version: page.version, add: [key], remove: [] }), ...done });
  const addEntry = useMutation({ mutationFn: (id: string) => client.reports.setEntries.mutate({ id: page.id, version: page.version, add: [id], remove: [] }), ...done });
  const addCustom = useMutation({ mutationFn: (id: string) => client.reports.setCustom.mutate({ id: page.id, version: page.version, add: [id], remove: [] }), ...done });
  const reason = page.flagged.reason ? t.m.reporting.flags[page.flagged.reason] : null;
  return (
    <Sheet open onClose={onClose} title={w.addBlocks} width={560}>
      <View style={{ gap: space[2] }}>
        {page.addable.map((b) => (
          <View key={b.key} style={{ gap: 2 }}>
            <Button label={interpolate(w.addBlock, { block: blockName(t.m, b.key) })} icon={PlusIcon} onPress={() => addBlock.mutate(b.key)} loading={addBlock.isPending && addBlock.variables === b.key} />
            {b.flagged && reason ? (
              <Text variant="caption" tone="muted">
                {reason}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
      {page.customChoices.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={3}>
            {w.addCustomTitle}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.addCustomHelp}
          </Text>
          {page.customChoices.map((c) => (
            <View key={c.id} style={{ gap: 2 }}>
              <Button label={interpolate(w.addCustom, { name: c.name })} icon={PlusIcon} onPress={() => addCustom.mutate(c.id)} loading={addCustom.isPending && addCustom.variables === c.id} />
              {c.flagged && reason ? (
                <Text variant="caption" tone="muted">
                  {reason}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {page.entryChoices.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={3}>
            {w.addEntryTitle}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.addEntryHelp}
          </Text>
          {page.entryChoices.map((e) => (
            <Button key={e.id} label={interpolate(w.addEntry, { entry: e.title })} icon={PlusIcon} onPress={() => addEntry.mutate(e.id)} loading={addEntry.isPending && addEntry.variables === e.id} />
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}

/** The blocks of a report in one language, with its words where it has them. */
function Blocks({
  laid,
  words,
  page,
  readerOpens,
  onEditFigure,
  onRemove,
  onEditWords,
  onDraft,
}: {
  laid: LaidReport;
  words: (ReportWords & { stale: boolean }) | null | 'none';
  page: ManagedReport | null;
  readerOpens: Reach;
  onEditFigure: ((f: LaidFigure) => void) | null;
  onRemove: ((key: LaidBlock['key']) => void) | null;
  onEditWords: (() => void) | null;
  onDraft: (() => void) | null;
}) {
  const t = useTheme();
  const [reasons, setReasons] = useState(false);
  const status = laid.blocks.find((b) => b.key === 'status');
  const open = useOpener(status, () => setReasons(true), readerOpens);
  const flagReason = page?.flagged.reason ? t.m.reporting.flags[page.flagged.reason] : null;
  const notesOf = (key: LaidBlock['key']) => {
    const lines = page?.notes.blocks.find((n) => n.block === key)?.notes;
    return page && lines ? { language: page.notes.language, lines } : null;
  };
  return (
    <View style={{ gap: space[4] }} {...inReport(laid.language)}>
      {laid.blocks.map((b) =>
        b.key === 'summary' ? (
          // Only someone who can write it is told that there is none: the copy its readers get has no such part.
          words === 'none' || (onEditWords === null && noWords(words)) ? null : <SummaryCard key={b.key} words={words} language={laid.language} page={page} onEdit={onEditWords} onDraft={onDraft} drafting={page?.drafting ?? false} />
        ) : (
          <BlockCard key={b.key} block={b} language={laid.language} open={readerOpens === 'none' ? null : open} flagReason={flagReason} onEditFigure={onEditFigure} onRemove={onRemove && b.key !== 'heading' ? () => onRemove(b.key) : null} notes={notesOf(b.key)} />
        ),
      )}
      {reasons && status ? <ReasonsSheet block={status} language={laid.language} onClose={() => setReasons(false)} /> : null}
    </View>
  );
}

function LiveView({ id, locale, onBack }: { id: string; locale: 'en' | 'ar'; onBack: () => void }) {
  const t = useTheme();
  const w = t.m.reports.live;
  const live = useReportLive(id, locale, true);
  if (live.isPending) return <PageSkeleton rows={3} />;
  if (!live.data) return <ErrorState onRetry={() => void live.refetch()} detail={live.error?.message} />;
  return (
    <View style={{ gap: space[4] }}>
      <Notice action={<Button label={w.back} size="small" onPress={onBack} />}>{live.data.sentOn ? interpolate(w.banner, { date: day(t.locale, live.data.sentOn) }) : w.bannerUnsent}</Notice>
      <Text variant="footnote" tone="muted">
        {w.wordsLeftOut}
      </Text>
      <Blocks laid={live.data.laid} words="none" page={null} readerOpens="none" onEditFigure={null} onRemove={null} onEditWords={null} onDraft={null} />
    </View>
  );
}

function LanguageChoice({ value, onChange }: { value: 'en' | 'ar'; onChange: (l: 'en' | 'ar') => void }) {
  const t = useTheme();
  return (
    <Segmented
      label={t.m.outgoing.documentLanguage}
      value={value}
      onChange={onChange}
      segments={[
        { value: 'en', label: t.m.plans.english },
        { value: 'ar', label: t.m.plans.arabic },
      ]}
    />
  );
}

type Dialog = 'approve' | 'reopen' | 'cancel' | 'add' | 'words' | null;

function ManagerReport({ page, language, onLanguage }: { page: ManagedReport; language: 'en' | 'ar'; onLanguage: (l: 'en' | 'ar') => void }) {
  const t = useTheme();
  const w = t.m.reports.report;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [figure, setFigure] = useState<LaidFigure | null>(null);
  const [live, setLive] = useState(false);
  const a = page.actions;
  const laid = page.laid.find((l) => l.language === language) ?? page.laid[0]!;
  const words = page.words[laid.language] ?? null;
  const onError = (e: unknown) => toast.error(reportsErrorText(t, e));
  const composeAgain = useMutation({ mutationFn: () => client.reports.composeAgain.mutate({ id: page.id, version: page.version }), onSuccess: async () => (await refresh(), toast.success(w.composedAgain)), onError });
  const draft = useMutation({ mutationFn: () => client.reports.draftWords.mutate({ id: page.id }), onSuccess: () => refresh(), onError });
  const remove = useMutation({ mutationFn: (key: LaidBlock['key']) => client.reports.setBlocks.mutate({ id: page.id, version: page.version, add: [], remove: [key] }), onSuccess: () => refresh(), onError });
  const reopen = useMutation({ mutationFn: () => client.reports.reopen.mutate({ id: page.id, version: page.version }), onSuccess: () => refresh(), onError });
  const cancel = useMutation({ mutationFn: () => client.reports.cancel.mutate({ id: page.id, version: page.version }), onSuccess: () => refresh(), onError });
  const flaggedCount = page.flagged.blocks.length + page.flagged.entries.length;
  const phone = t.layout === 'phone';
  const kindFor = interpolate(w.kindFor, { kind: reportKindName(t.locale, page.kind), audience: page.party ?? audienceName(t.locale, page.audience) });
  const period = page.period.from === page.period.to ? day(t.locale, page.period.to) : interpolate(w.period, { from: day(t.locale, page.period.from), to: day(t.locale, page.period.to) });

  const panel = (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }} role="group" aria-label={w.actionsLabel}>
        {page.approvedBy && page.approvedOn ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.approvedBy, { name: page.approvedBy, date: day(t.locale, page.approvedOn) })}
          </Text>
        ) : null}
        {page.sentOn ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.sentOn, { date: day(t.locale, page.sentOn) })}
          </Text>
        ) : null}
        {page.laid.length > 1 && !phone ? <LanguageChoice value={laid.language} onChange={onLanguage} /> : null}
        {/* Download, the live link and "Mark as sent", once the latest approval matches the report (section 12.1). */}
        {a.deliver ? <ReportDeliveryActions reportId={page.id} /> : null}
        {page.status === 'draft' && !a.approve ? (
          <Text variant="caption" tone="muted">
            {w.pmApproves}
          </Text>
        ) : null}
        {a.composeAgain ? (
          <View style={{ gap: space[1] }}>
            <Button label={w.composeAgain} icon={ArrowsClockwiseIcon} loading={composeAgain.isPending} onPress={() => composeAgain.mutate()} />
            <Text variant="caption" tone="muted">
              {w.composeAgainHelp}
            </Text>
          </View>
        ) : null}
        {a.edit && (page.addable.length > 0 || page.entryChoices.length > 0 || page.customChoices.length > 0) ? <Button label={w.addBlocks} icon={PlusIcon} onPress={() => setDialog('add')} /> : null}
        {/* A client's report on a project with sprints: the burndown and the releases' likely dates go in only on purpose (section 17.5). */}
        {a.edit ? <ClientParts page={page} /> : null}
        {a.live ? <Button label={t.m.reports.live.open} onPress={() => setLive(true)} /> : null}
        {a.reopen ? <Button label={w.reopen} loading={reopen.isPending} onPress={() => reopen.mutate()} /> : null}
      </View>
    </Card>
  );

  const body = live ? (
    <LiveView id={page.id} locale={laid.language} onBack={() => setLive(false)} />
  ) : (
    <Blocks
      laid={laid}
      words={words}
      page={page}
      readerOpens="all"
      onEditFigure={a.edit ? setFigure : null}
      onRemove={a.edit ? (key) => remove.mutate(key) : null}
      onEditWords={a.edit ? () => setDialog('words') : null}
      onDraft={a.edit && page.deputy ? () => draft.mutate() : null}
    />
  );
  return (
    <>
      <PageHeader
        fact={`${kindFor} · ${period}`}
        title={laid.title}
        // Approving is the page's one main action: in the phone's bar, and in the header's corner on wider screens.
        main={a.approve ? { label: w.approve, onPress: () => setDialog('approve') } : undefined}
        action={
          <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
            {page.late ? <Status tone="red" label={t.m.reports.page.late} /> : null}
            <Status tone={OUTGOING_STATUS_TONE[page.status]} label={t.m.reports.page.statuses[page.status]} />
            {a.cancel ? (
              <MoreMenu
                label={w.more}
                item={w.cancel}
                confirm={{ title: interpolate(w.cancelTitle, { title: laid.title }), body: w.cancelBody, label: w.cancel }}
                busy={cancel.isPending}
                onConfirm={() => cancel.mutate()}
              />
            ) : null}
          </View>
        }
      />
      <View style={{ gap: space[4] }}>
        {flaggedCount > 0 && page.status === 'draft' ? <Notice tone="warning">{pluralise(t.locale, w.flaggedCount, flaggedCount)}</Notice> : null}
        {(page.status === 'approved' || page.status === 'sent') && !page.approvalMatches ? <Notice tone="warning">{w.approvalStale}</Notice> : null}
        {page.removed.length > 0
          ? page.removed.map((r) => (
              <Text key={r.key} variant="footnote" tone="muted">
                {`${blockName(t.m, r.key)}: ${interpolate(w.removedBy, { name: r.by })}`}
              </Text>
            ))
          : null}
        {/* Beside the report where the screen is wide enough for both; above it on a tablet, so the report keeps the width; on a phone the report comes first. */}
        {t.layout === 'desktop' ? (
          <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 0 }}>{body}</View>
            <View style={{ width: 320 }}>{panel}</View>
          </View>
        ) : phone ? (
          <View style={{ gap: space[4] }}>
            {page.laid.length > 1 ? <LanguageChoice value={laid.language} onChange={onLanguage} /> : null}
            {body}
            {panel}
          </View>
        ) : (
          <View style={{ gap: space[4] }}>
            {panel}
            {body}
          </View>
        )}
      </View>
      <View style={{ marginTop: space[5] }}>
        <CommentThread target={{ projectId: page.projectId, subjectType: 'report', subjectId: page.id, readers: { kind: 'report', ...page.commentReaders } }} />
      </View>
      {dialog === 'approve' ? <ApprovalSheet page={page} laid={laid} onClose={() => setDialog(null)} /> : null}
      {dialog === 'add' ? <AddSheet page={page} onClose={() => setDialog(null)} /> : null}
      {dialog === 'words' ? <WordsSheet id={page.id} version={page.version} language={laid.language} words={words} onClose={() => setDialog(null)} /> : null}
      {figure ? <FigureSheet id={page.id} version={page.version} digits={page.digits} figure={figure} onClose={() => setFigure(null)} /> : null}
    </>
  );
}

export function ReportScreen() {
  const t = useTheme();
  const router = useRouter();
  const { project, projectRole } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [language, setLanguage] = useState<'en' | 'ar'>(t.locale);
  const [live, setLive] = useState(false);
  const page = useReport(id, language);
  const back = <PageBack label={t.m.reports.page.title} onPress={() => router.push('/report/reports')} style={{ marginBottom: space[3] }} />;
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) {
    return (
      <View>
        {back}
        <ErrorState notFound={t.m.reports.errors.notFound} onRetry={() => void page.refetch()} detail={page.error?.message} />
      </View>
    );
  }
  const p = page.data;
  if (p.view === 'manager') {
    return (
      <View>
        {back}
        <ManagerReport page={p} language={language} onLanguage={setLanguage} />
      </View>
    );
  }
  const laid = p.laid.find((l) => l.language === language) ?? p.laid[0]!;
  // Members who read the Schedule open a task from a figure; nothing else of the project is theirs to open from here.
  const opens: Reach = projectRole === 'team' || projectRole === 'sponsor' ? 'tasks' : 'none';
  return (
    <View>
      {back}
      <PageHeader fact={interpolate(t.m.reports.report.sentOn, { date: day(t.locale, p.sentOn) })} title={laid.title} action={<Status tone="ink" label={t.m.reports.page.statuses.sent} />} />
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: 'row', gap: space[3], flexWrap: 'wrap', alignItems: 'center' }}>
          {p.laid.length > 1 ? <LanguageChoice value={laid.language} onChange={setLanguage} /> : null}
          {p.live && !live ? <Button label={t.m.reports.live.open} onPress={() => setLive(true)} /> : null}
        </View>
        {live ? (
          <LiveView id={p.id} locale={laid.language} onBack={() => setLive(false)} />
        ) : (
          <>
            <Notice>{t.m.reports.report.frozen}</Notice>
            <Blocks laid={laid} words={p.words[laid.language] ?? null} page={null} readerOpens={opens} onEditFigure={null} onRemove={null} onEditWords={null} onDraft={null} />
          </>
        )}
        {project ? <CommentThread target={{ projectId: project.id, subjectType: 'report', subjectId: p.id, readers: { kind: 'report', ...p.commentReaders } }} /> : null}
      </View>
    </View>
  );
}

