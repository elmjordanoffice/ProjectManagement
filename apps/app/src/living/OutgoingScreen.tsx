/**
 * An outgoing document's page (docs/living-plans.md 7): the payment request laid out exactly as it
 * is exported, its status and what it rests on, and what the person may do with it now. The
 * managers edit and compose drafts again; only the project manager approves, reopens, cancels, marks
 * sent and records what followed. Copy and Download work only while the document is as approved.
 * Almodeer sends nothing.
 */
import { useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { formatNumber, interpolate, type Locale } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { enteredDay } from '../lib/dates';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { TAB_BAR_HEIGHT } from '../shell/TabBar';
import { useSession } from '../state/session';
import { SignedCopy } from '../archive/SignedCopy';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  DateField,
  ErrorState,
  IconButton,
  MenuItem,
  MenuSection,
  PageBack,
  PageHeader,
  PageSkeleton,
  Popover,
  RadioGroup,
  Segmented,
  Sheet,
  Status,
  Text,
  TextField,
  domProps,
  useToast,
  web,
  type IconComponent,
  type PressRef,
} from '../ui';
import { ArrowsClockwiseIcon, CopyIcon, DotsThreeIcon, DownloadSimpleIcon, PencilSimpleIcon, SealCheckIcon, TrashIcon } from '../ui/icons';
import { dayProblemText, livingErrorText, useRefreshLiving, type ManagerPage, type OutgoingPage } from './data';
import { MarkSentSheet } from './MarkSentSheet';
import { methodOptions } from './PaymentEventSheet';
import { fullDay, occurrenceWords } from './words';
import { OUTGOING_STATUS_TONE } from '../ui/statusColours';

type Doc = OutgoingPage['doc'];
type Block = Doc['sections'][number]['blocks'][number];
type Dialog = 'approve' | 'reopen' | 'cancel' | 'export' | 'markSent' | 'invoice' | 'paid' | 'edit' | null;

export default function OutgoingScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { project } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [language, setLanguage] = useState<Locale | null>(null);
  const page = useQuery(
    trpc.outgoing.get.queryOptions({ projectId: project?.id ?? '', id: id ?? '', language: language ?? undefined }, { enabled: !!project && !!id, placeholderData: (prev) => prev }),
  );
  const manager = page.data?.view === 'manager';
  const back = <PageBack label={t.m.outgoing.back} onPress={() => router.push(manager ? '/plan/documents?view=outgoing' : '/plan/documents?view=sent')} style={{ marginBottom: space[3] }} />;
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) {
    return (
      <View>
        {back}
        <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />
      </View>
    );
  }
  const p = page.data;
  const shownLanguage = language ?? p.language;
  return (
    <View>
      {back}
      {p.view === 'manager' ? (
        <ManagerDocument page={p} language={shownLanguage} onLanguage={setLanguage} />
      ) : (
        <>
          <PageHeader fact={p.sentOn ? interpolate(t.m.outgoing.sentOn, { date: fullDay(t.locale, p.sentOn) }) : t.m.outgoing.statuses.sent} title={p.title} />
          <View style={{ gap: space[4] }}>
            <SignedCopy outgoingId={p.id} label={p.title} canAttach={false} />
            <LanguageChoice value={shownLanguage} onChange={setLanguage} />
            <DocumentBody doc={p.doc} />
          </View>
        </>
      )}
    </View>
  );
}

function LanguageChoice({ value, onChange }: { value: Locale; onChange: (l: Locale) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {t.m.outgoing.documentLanguage}
      </Text>
      <Segmented
        label={t.m.outgoing.documentLanguage}
        value={value}
        onChange={onChange}
        segments={[
          { value: 'en', label: t.m.plans.english },
          { value: 'ar', label: t.m.plans.arabic },
        ]}
      />
    </View>
  );
}

/** The document as code laid it out for export, in its own language and direction. Composed by code, so in ink. */
export function DocumentBody({ doc }: { doc: Doc }) {
  const t = useTheme();
  const lang = doc.language;
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[8]}>
      <View style={{ gap: space[5] }} {...domProps({ lang, dir: lang === 'ar' ? 'rtl' : 'ltr' })}>
        <View style={{ gap: space[2] }}>
          <Text variant="title1" level={2} lang={lang}>
            {doc.title}
          </Text>
          {doc.meta.map((line, i) => (
            <Text key={`${line}-${i}`} variant="footnote" tone="muted" lang={lang}>
              {line}
            </Text>
          ))}
        </View>
        {doc.sections.map((s, i) => (
          <View key={`${s.heading}-${i}`} style={{ gap: space[3] }}>
            {s.heading ? (
              <Text variant="headline" level={3} lang={lang}>
                {s.heading}
              </Text>
            ) : null}
            {s.blocks.map((b, j) => (
              <BlockView key={j} block={b} lang={lang} />
            ))}
          </View>
        ))}
        {doc.footer ? (
          <Text variant="caption" tone="muted" lang={lang} style={{ paddingTop: space[3], borderTopWidth: 1, borderTopColor: t.c.line }}>
            {doc.footer}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

function BlockView({ block: b, lang }: { block: Block; lang: Locale }) {
  const t = useTheme();
  // The document keeps its own language's alignment: an English request read in the Arabic interface
  // still starts on the left. On the web each line still finds its own direction, for a quote in the
  // other language, so the start side is named outright there. Native text swaps left and right in a
  // right-to-left interface, so there the document's writing direction sets its start instead.
  const start = Platform.OS === 'web' ? ({ textAlign: lang === 'ar' ? 'right' : 'left' } as const) : ({ writingDirection: lang === 'ar' ? 'rtl' : 'ltr' } as const);
  switch (b.type) {
    case 'paragraph':
      return (
        <View style={{ gap: 2 }}>
          <Text variant="body" autoDirection selectable style={start}>
            {b.text}
          </Text>
          {b.sources ? (
            <Text variant="caption" tone="muted" autoDirection style={start}>
              {b.sources}
            </Text>
          ) : null}
        </View>
      );
    case 'list':
      return (
        <View role="list" style={{ gap: space[1] }}>
          {b.items.map((item, i) => (
            <View key={i} role="listitem" style={{ flexDirection: 'row', gap: space[2] }}>
              <Text variant="body" aria-hidden>
                •
              </Text>
              <View style={{ flex: 1 }}>
                <Text variant="body" autoDirection style={start}>
                  {item.text}
                </Text>
                {item.sources ? (
                  <Text variant="caption" tone="muted" autoDirection style={start}>
                    {item.sources}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      );
    case 'note':
      return (
        <View style={{ padding: space[3], borderRadius: radius.s, backgroundColor: t.c.surface }}>
          <Text variant="footnote" lang={lang} autoDirection style={start}>
            {b.text}
          </Text>
        </View>
      );
    case 'fields':
      return (
        <View style={{ borderTopWidth: 1, borderTopColor: t.c.line }}>
          {b.rows.map((r, i) => (
            <View key={`${r.label}-${i}`} style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: t.layout === 'phone' ? 2 : space[4], paddingVertical: space[2], borderBottomWidth: 1, borderBottomColor: t.c.line }}>
              {/* Shares of the row rather than a fixed label width: an amount cannot wrap, so the value needs the larger share in a narrow card. */}
              <Text variant="footnote" tone="muted" lang={lang} style={t.layout === 'phone' ? undefined : { flex: 2 }}>
                {r.label}
              </Text>
              <Text variant="body" weight="500" autoDirection tabular style={[{ flex: t.layout === 'phone' ? undefined : 3 }, start]}>
                {r.value}
              </Text>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View role="table" style={{ borderWidth: 1, borderColor: t.c.line, borderRadius: radius.s, overflow: 'hidden' }}>
          <View role="row" style={{ flexDirection: 'row', backgroundColor: t.c.surface }}>
            {b.header.map((h, i) => (
              <Text key={i} role="columnheader" variant="footnote" weight="600" lang={lang} style={{ flex: 1, padding: space[2] }}>
                {h}
              </Text>
            ))}
          </View>
          {b.rows.map((row, i) => (
            <View key={i} role="row" style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: t.c.line }}>
              {row.map((cell, j) => (
                <Text key={j} role="cell" variant="footnote" autoDirection style={[{ flex: 1, padding: space[2] }, start]}>
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    case 'visual':
      return (
        <Text variant="footnote" tone="muted" lang={lang} autoDirection style={start}>
          {b.alt}
        </Text>
      );
    case 'signatures':
      return (
        <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[5] }}>
          {b.parties.map((p, i) => (
            <View key={`${p.heading}-${i}`} style={{ flex: 1, gap: space[3] }}>
              <Text variant="footnote" weight="600" lang={lang}>
                {p.heading}
              </Text>
              {p.lines.map((line, j) => (
                <View key={j} style={{ gap: space[1] }}>
                  <View style={{ height: space[6], borderBottomWidth: 1, borderBottomColor: t.c.controlLine }} />
                  <Text variant="caption" tone="muted" lang={lang}>
                    {line}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

/** The status in steps, each with its day: drafted, approved, sent, the invoice received, due, paid or cancelled. */
function Timeline({ page }: { page: ManagerPage }) {
  const t = useTheme();
  const o = t.m.outgoing.timeline;
  const invoiceOn = page.invoiceReceivedOn;
  const dueOn = page.dueOn;
  const paidOn = page.outcome === 'paid' ? page.outcomeOn : null;
  const steps: string[] = [];
  if (page.status === 'cancelled') steps.push(o.cancelled);
  else {
    steps.push(page.approvedOn ? interpolate(o.approved, { date: fullDay(t.locale, page.approvedOn) }) : o.draft);
    if (page.sentOn) steps.push(interpolate(o.sent, { date: fullDay(t.locale, page.sentOn) }));
    if (invoiceOn) steps.push(interpolate(o.invoice, { date: fullDay(t.locale, invoiceOn) }));
    if (dueOn) steps.push(interpolate(page.dueNonWorking ? o.dueNonWorking : o.due, { date: fullDay(t.locale, dueOn) }));
    if (paidOn) steps.push(interpolate(o.paid, { date: fullDay(t.locale, paidOn) }));
  }
  return (
    <View role="list" aria-label={t.m.outgoing.status} style={{ gap: space[2] }}>
      {steps.map((s, i) => (
        <View key={s} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <View aria-hidden style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === steps.length - 1 ? t.c.ink : t.c.controlLine }} />
          <Text variant="footnote" weight={i === steps.length - 1 ? '600' : '400'}>
            {s}
          </Text>
        </View>
      ))}
    </View>
  );
}

interface Action {
  key: Exclude<Dialog, null> | 'copy' | 'composeAgain';
  label: string;
  icon?: IconComponent;
  primary?: boolean;
  destructive?: boolean;
}

function ManagerDocument({ page, language, onLanguage }: { page: ManagerPage; language: Locale; onLanguage: (l: Locale) => void }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const insets = useSafeAreaInsets();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef | null>(null);
  const a = page.actions;
  const changed = page.sources.some((s) => s.state !== 'current');
  const stale = (page.status === 'approved' || page.status === 'sent') && !a.export;

  const copy = useMutation({
    mutationFn: async () => {
      const { text } = await client.outgoing.text.mutate({ id: page.id, language });
      await Clipboard.setStringAsync(text);
    },
    onSuccess: () => toast.success(o.copied),
    // A refusal from the server says why; anything else is the clipboard.
    onError: (e) => toast.error(errorCode(e) ? livingErrorText(t, e) : o.copyFailed),
  });
  const composeAgain = useMutation({
    mutationFn: () => client.outgoing.composeAgain.mutate({ id: page.id, version: page.version }),
    onSuccess: async (r) => {
      if (r.ok) toast.success(o.composedAgain);
      else toast.error(t.m.payment.problems[r.problem]);
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });

  const actions: Action[] = [];
  if (a.approve) actions.push({ key: 'approve', label: o.approve, icon: SealCheckIcon, primary: true });
  if (a.markSent) actions.push({ key: 'markSent', label: o.markSent, primary: true });
  if (a.invoiceReceived) actions.push({ key: 'invoice', label: o.invoiceReceived, primary: !a.markSent });
  if (a.outcome) actions.push({ key: 'paid', label: o.markPaid, primary: !a.invoiceReceived });
  if (a.export) actions.push({ key: 'export', label: o.download, icon: DownloadSimpleIcon }, { key: 'copy', label: o.copy, icon: CopyIcon });
  if (a.edit) actions.push({ key: 'edit', label: o.edit, icon: PencilSimpleIcon });
  if (a.composeAgain) actions.push({ key: 'composeAgain', label: o.composeAgain, icon: ArrowsClockwiseIcon });
  if (a.reopen) actions.push({ key: 'reopen', label: o.reopen });
  if (a.cancel) actions.push({ key: 'cancel', label: o.cancel, icon: TrashIcon, destructive: true });
  const run = (key: Action['key']) => {
    setMenu(false);
    if (key === 'copy') copy.mutate();
    else if (key === 'composeAgain') composeAgain.mutate();
    else setDialog(key);
  };
  const primary = actions.find((x) => x.primary);
  const rest = actions.filter((x) => x !== primary);

  const banners = (
    <>
      {changed && page.status !== 'sent' && page.status !== 'cancelled' ? <Notice tone="warning">{o.evidenceChanged}</Notice> : null}
      {stale ? <Notice tone="warning">{o.approvalStale}</Notice> : null}
    </>
  );
  const panel = (
    <Card padding={space[5]}>
      <View style={{ gap: space[5] }}>
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {o.status}
          </Text>
          <Timeline page={page} />
        </View>
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {o.sources}
          </Text>
          <View role="list" style={{ gap: space[2] }}>
            {page.sources.map((s) => (
              <View key={s.fact.id} role="listitem" style={{ gap: 2 }}>
                <Text variant="footnote" autoDirection>
                  {s.fact.label}
                </Text>
                <View style={{ flexDirection: 'row' }}>
                  <Status tone={s.state === 'current' ? 'green' : 'amber'} label={o.sourceStates[s.state]} />
                </View>
              </View>
            ))}
          </View>
        </View>
        <LanguageChoice value={language} onChange={onLanguage} />
        {!phone ? (
          <View style={{ gap: space[2] }}>
            {actions.map((x) => (
              <Button
                key={x.key}
                label={x.label}
                icon={x.icon}
                variant={x === primary ? 'primary' : x.destructive ? 'quiet' : 'secondary'}
                loading={(x.key === 'copy' && copy.isPending) || (x.key === 'composeAgain' && composeAgain.isPending)}
                onPress={() => run(x.key)}
              />
            ))}
          </View>
        ) : null}
        {page.status === 'approved' ? (
          <Text variant="caption" tone="muted">
            {o.nothingSent}
          </Text>
        ) : null}
      </View>
    </Card>
  );

  return (
    <>
      {/* The status already shows beside the title, so the eyebrow names the request instead. */}
      <PageHeader
        fact={interpolate(t.m.outgoingDoc.paymentRequest, { number: formatNumber(t.locale, page.sequence) })}
        title={page.title}
        action={
          <View style={{ flexDirection: 'row' }}>
            <Status tone={OUTGOING_STATUS_TONE[page.status]} label={page.outcome === 'paid' ? o.paidStatus : o.statuses[page.status]} />
          </View>
        }
      />
      <View style={{ gap: space[4] }}>
        {banners}
        {phone ? (
          <View style={{ gap: space[4] }}>
            <DocumentBody doc={page.doc} />
            {panel}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <DocumentBody doc={page.doc} />
            </View>
            <View style={{ width: t.layout === 'desktop' ? 320 : 280 }}>{panel}</View>
          </View>
        )}
      </View>
      {phone && actions.length > 0 ? (
        <View
          style={[
            { flexDirection: 'row', gap: space[2], alignItems: 'center', marginTop: space[4], padding: space[3], borderRadius: radius.l, backgroundColor: t.c.card, borderWidth: 1, borderColor: t.c.cardEdge },
            // It stays above the floating tab bar, which sits over the bottom of a phone's screen.
            web({ position: 'sticky', bottom: insets.bottom + TAB_BAR_HEIGHT + space[4] }),
          ]}
        >
          {primary ? (
            <View style={{ flex: 1 }}>
              <Button label={primary.label} icon={primary.icon} variant="primary" block onPress={() => run(primary.key)} />
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {rest.length > 0 ? (
            <>
              <IconButton ref={anchor} icon={DotsThreeIcon} label={o.more} filled aria-haspopup="menu" onPress={() => setMenu(true)} />
              <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={o.more} width={260}>
                <MenuSection>
                  {rest.map((x) => (
                    <MenuItem key={x.key} label={x.label} icon={x.icon} destructive={x.destructive} onPress={() => run(x.key)} />
                  ))}
                </MenuSection>
              </Popover>
            </>
          ) : null}
        </View>
      ) : null}
      <Dialogs dialog={dialog} page={page} language={language} onClose={() => setDialog(null)} />
    </>
  );
}

function Dialogs({ dialog, page, language, onClose }: { dialog: Dialog; page: ManagerPage; language: Locale; onClose: () => void }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const done = (message: string) => async () => {
    toast.success(message);
    await refresh();
    onClose();
  };
  const onError = (e: unknown) => toast.error(livingErrorText(t, e));
  const approve = useMutation({ mutationFn: () => client.outgoing.approve.mutate({ id: page.id, version: page.version }), onSuccess: done(o.approved), onError });
  const reopen = useMutation({ mutationFn: () => client.outgoing.reopen.mutate({ id: page.id, version: page.version }), onSuccess: done(o.reopened), onError });
  return (
    <>
      <ConfirmDialog
        open={dialog === 'approve'}
        title={interpolate(o.approveTitle, { title: page.title })}
        body={o.approveBody}
        confirmLabel={o.approve}
        busy={approve.isPending}
        onConfirm={() => approve.mutate()}
        onCancel={onClose}
      />
      <ConfirmDialog
        open={dialog === 'reopen'}
        title={interpolate(o.reopenTitle, { title: page.title })}
        body={o.reopenBody}
        confirmLabel={o.reopen}
        busy={reopen.isPending}
        onConfirm={() => reopen.mutate()}
        onCancel={onClose}
      />
      {dialog === 'cancel' ? <CancelSheet page={page} onClose={onClose} /> : null}
      {dialog === 'export' ? <ExportSheet page={page} language={language} onClose={onClose} /> : null}
      {dialog === 'markSent' ? <MarkSentSheet id={page.id} version={page.version} title={page.title} today={page.today} approvedOn={page.approvedOn} onClose={onClose} /> : null}
      {dialog === 'invoice' ? <DaySheet page={page} kind="invoice" onClose={onClose} /> : null}
      {dialog === 'paid' ? <DaySheet page={page} kind="paid" onClose={onClose} /> : null}
      {dialog === 'edit' ? <EditSheet page={page} onClose={onClose} /> : null}
    </>
  );
}

/** "Cancel the document" beside "Keep it": a plain Cancel button would read as the same words. */
function CancelSheet({ page, onClose }: { page: ManagerPage; onClose: () => void }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const cancel = useMutation({
    mutationFn: () => client.outgoing.cancel.mutate({ id: page.id, version: page.version }),
    onSuccess: async () => {
      toast.success(o.cancelled);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(o.cancelTitle, { title: page.title })}
      description={o.cancelBody}
      width={480}
      footer={
        <>
          <Button label={o.keep} onPress={onClose} block={phone} />
          <Button label={o.cancel} variant="destructive" loading={cancel.isPending} block={phone} onPress={() => cancel.mutate()} />
        </>
      }
    />
  );
}

function ExportSheet({ page, language, onClose }: { page: ManagerPage; language: Locale; onClose: () => void }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const client = useTRPCClient();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [format, setFormat] = useState<'docx' | 'pdf'>('docx');
  const [lang, setLang] = useState<Locale>(language);
  const exportFile = useMutation({
    meta: asksForFile,
    mutationFn: () => client.outgoing.exportLink.mutate({ id: page.id, format, language: lang }),
    onSuccess: async ({ url }) => {
      await openFileLink(url);
      onClose();
    },
    onError: (e) => toast.error(errorCode(e) ? livingErrorText(t, e) : o.exportFailed),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(o.exportTitle, { title: page.title })}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={exportFile.isPending ? t.m.plans.exportPreparing : t.m.plans.exportGo}
            icon={DownloadSimpleIcon}
            variant="primary"
            loading={exportFile.isPending}
            block={phone}
            onPress={() => exportFile.mutate()}
          />
        </>
      }
    >
      <Field label={t.m.plans.exportFormat}>
        <Segmented
          label={t.m.plans.exportFormat}
          value={format}
          onChange={setFormat}
          segments={[
            { value: 'docx', label: t.m.plans.word },
            { value: 'pdf', label: t.m.plans.pdf },
          ]}
        />
      </Field>
      <Field label={t.m.plans.exportLanguage}>
        <Segmented
          label={t.m.plans.exportLanguage}
          value={lang}
          onChange={setLang}
          segments={[
            { value: 'en', label: t.m.plans.english },
            { value: 'ar', label: t.m.plans.arabic },
          ]}
        />
      </Field>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      {children}
    </View>
  );
}

/**
 * The day the invoice was received, or the day it was paid: no later than today, and a payment not
 * before it was sent. The field starts empty: the due date is counted from the invoice's day, so a
 * day nobody entered would set a due date nobody gave.
 */
function DaySheet({ page, kind, onClose }: { page: ManagerPage; kind: 'invoice' | 'paid'; onClose: () => void }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [on, setOn] = useState('');
  const day = enteredDay(on, { today: page.today, from: kind === 'paid' ? page.sentOn : null });
  const save = useMutation({
    mutationFn: async () => {
      if (!day.ok) return null;
      if (kind === 'invoice') {
        const r = await client.outgoing.invoiceReceived.mutate({ id: page.id, version: page.version, on: day.day });
        return interpolate(o.invoiceSaved, { date: occurrenceWords(t.locale, t.m, { on: r.dueOn, candidates: null, nonWorking: r.dueNonWorking }) ?? r.dueOn });
      }
      await client.outgoing.outcome.mutate({ id: page.id, version: page.version, outcome: 'paid', on: day.day });
      return o.paidSaved;
    },
    onSuccess: async (message) => {
      if (!message) return;
      toast.success(message);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={kind === 'invoice' ? o.invoiceTitle : interpolate(o.paidTitle, { title: page.title })}
      description={kind === 'invoice' ? o.invoiceBody : undefined}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={o.save} variant="primary" disabled={!day.ok} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <DateField
        label={kind === 'invoice' ? o.invoiceOn : o.paidField}
        value={on}
        onChangeText={setOn}
        error={dayProblemText(t, day.ok ? null : day.problem, t.m.contractErrors.beforeSent)}
      />
    </Sheet>
  );
}

/** A draft's title and note; the project manager also chooses the figure when a payment term gives two that disagree. */
function EditSheet({ page, onClose }: { page: ManagerPage; onClose: () => void }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [title, setTitle] = useState(page.title);
  const [note, setNote] = useState(page.note ?? '');
  // Offered only when the term's percentage and amount disagree, and nothing is picked for the
  // project manager: the method a draft uses may be one code worked out, which is not their choice.
  const choice = page.methodChoice;
  const [method, setMethod] = useState<'percentage' | 'amount' | null>(choice?.chosen ?? null);
  const choosesMethod = page.actions.approve && choice !== null;
  const save = useMutation({
    mutationFn: () =>
      client.outgoing.edit.mutate({
        id: page.id,
        version: page.version,
        patch: { title: title.trim() || undefined, note: note.trim(), method: choosesMethod && method && method !== choice.chosen ? method : undefined },
      }),
    onSuccess: async (r) => {
      if (!r.ok) {
        toast.error(t.m.payment.problems[r.problem]);
        return;
      }
      toast.success(o.saved);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={o.editTitle}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={o.save} variant="primary" disabled={!title.trim()} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <TextField label={o.titleField} value={title} onChangeText={setTitle} maxLength={300} />
      <TextField label={o.noteField} value={note} onChangeText={setNote} help={o.noteHelp} maxLength={2000} multiline />
      {choosesMethod ? (
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" tone="muted">
            {o.methodBody}
          </Text>
          <RadioGroup label={o.method} value={method} options={methodOptions(t, choice)} onChange={setMethod} />
        </View>
      ) : null}
    </Sheet>
  );
}
