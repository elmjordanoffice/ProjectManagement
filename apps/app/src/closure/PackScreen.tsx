/**
 * A closure pack (docs/closure-and-portfolio.md sections 3, 4 and 8), at /report/stages/closure/[id]. Its
 * answer first, in a sentence ("9 items and 1 milestone for Qamar Health Cluster; 1 flag to settle before
 * approval."), then, for the managers, "What goes in" and "The document": on a computer side by side while a
 * draft, on a tablet one above the other, on a phone as the two views of a segmented control. Once approved
 * the document leads, with what the project manager does with it beside it: export, the package, the link,
 * "Mark as sent", the answer from paper. Approving, or marking sent, is the page's one main action. A reader
 * of the sent pack (its party, the sponsor or others ticked) reads the document and downloads its items
 * through it; the party's representatives answer it here until the project is archived.
 *
 * A draft with no item says there is nothing to hand over yet, and how many of its milestones are done; its main action is
 * "Open Documents", with approving kept beside the history. A returned pack's next step, "Prepare a new pack
 * from this one", is its main action, and it offers no export, package or link. The party's own
 * representative reads who handed the pack over and by when to answer, the state "Awaiting your answer",
 * and goes back to Reports → Sent, where they found it.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { PackState } from '@almodeer/domain';
import { formatDate, interpolate, packItemShownKind, packItemShownName, packSentence, packTitle, packToPartySentence, setApart } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { AddFileSheet } from '../archive/AddFileSheet';
import { openFileLink } from '../lib/files';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Icon, PageBack, PageHeader, Segmented, Skeleton, Status, Text, useToast } from '../ui';
import { ArchiveIcon, CheckIcon, LockSimpleIcon, DownloadSimpleIcon, HandshakeIcon, LinkSimpleIcon, PackageIcon, PaperPlaneTiltIcon, SignatureIcon, WarningIcon } from '../ui/icons';
import { closureErrorText, useClosureRefresh, usePack, type ManagerPack, type SharedPack } from './data';
import { DocumentView, useOpenRecord } from './DocumentView';
import { ItemsView } from './ItemsView';
import { PackPdf } from './PackLinkPage';
import { AnswerBySheet, ApproveSheet, EntriesSheet, ExportSheet, LetterSheet, LinkSheet, PackageSheet, PartyAnswerSheet, RecordAnswerSheet, SendSheet } from './PackSheets';
import { PACK_STATE_TONE } from './tones';

type Dialog = 'approve' | 'answerBy' | 'letter' | 'entries' | 'export' | 'package' | 'link' | 'send' | 'record' | 'copy' | 'cancel' | null;

/** The pack's answer first (section 3.2), for its managers. */
function managerSentence(locale: 'en' | 'ar', p: ManagerPack): string {
  switch (p.state) {
    case 'draft':
      return packSentence(locale, { state: 'draft', party: p.party, items: p.counts.items, milestones: p.counts.milestones, flags: p.counts.flags, done: p.counts.done });
    case 'approved':
      return packSentence(locale, { state: 'approved', approvedOn: p.approvedOn ?? p.today });
    case 'sent':
      return packSentence(locale, { state: 'sent', party: p.party, sentOn: p.sentOn ?? p.today, answerBy: p.answerBy });
    case 'accepted':
      return packSentence(locale, { state: 'accepted', on: p.answer?.on ?? '', name: p.answer?.by ?? '' });
    case 'signed':
      return packSentence(locale, { state: 'signed', on: p.answer?.on ?? '', copy: p.signedCopy });
    case 'returned':
      return packSentence(locale, { state: 'returned', on: p.answer?.on ?? '', party: p.party, reason: p.answer?.reason ?? '' });
    case 'cancelled':
      return packSentence(locale, { state: 'cancelled', party: p.party });
  }
}

/** The pack's language choice, when it is written in both. */
function LanguageChoice({ value, onChange }: { value: 'en' | 'ar'; onChange: (v: 'en' | 'ar') => void }) {
  const t = useTheme();
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <Segmented<'en' | 'ar'>
        label={t.m.closure.export.language}
        value={value}
        onChange={onChange}
        segments={[
          { value: 'en', label: 'English', lang: 'en' },
          { value: 'ar', label: 'العربية', lang: 'ar' },
        ]}
      />
    </View>
  );
}

/**
 * The pack's skeleton, shaped like the page it stands for (docs/closure-and-portfolio.md section 3.5): its title
 * and sentence, then "What goes in" as a grid of tiles beside the document's panel on a computer, one above the
 * other on a tablet, and a list of rows 44 high under the views on a phone.
 */
export function PackSkeleton() {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const tile = (i: number) => (
    <View key={i} style={{ width: 260, borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge, overflow: 'hidden' }}>
      <Skeleton height={96} round={0} />
      <View style={{ padding: space[3], gap: space[2] }}>
        <Skeleton width="80%" height={14} />
        <Skeleton width="50%" height={12} />
      </View>
    </View>
  );
  const grid = phone ? (
    <View style={{ gap: 0 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ minHeight: 44, paddingVertical: space[2], flexDirection: 'row', alignItems: 'center', gap: space[3], borderBottomWidth: 1, borderBottomColor: t.c.cardEdge }}>
          <View style={{ flex: 1, gap: space[1] }}>
            <Skeleton width="70%" height={14} />
            <Skeleton width="40%" height={12} />
          </View>
          <Skeleton width={44} height={26} round={radius.pill} />
        </View>
      ))}
    </View>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>{[0, 1, 2, 3].map(tile)}</View>
  );
  const document = (
    <Card padding={space[6]}>
      <View style={{ gap: space[3] }}>
        <Skeleton width="60%" height={22} />
        <Skeleton width="45%" height={12} />
        <View style={{ height: space[2] }} />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width={i === 3 ? '70%' : '100%'} height={14} />
        ))}
      </View>
    </Card>
  );
  return (
    <View aria-busy aria-label={t.m.closure.card.loading} role="progressbar" style={{ gap: space[4] }} testID="pack-skeleton">
      <Skeleton width={280} height={34} round={radius.s} />
      <Skeleton width="75%" height={22} />
      {phone ? <Skeleton height={36} round={radius.pill} /> : null}
      {t.layout === 'desktop' ? (
        <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
          <View style={{ flex: 11, minWidth: 0, gap: space[3] }}>
            <Skeleton width={140} height={22} />
            {grid}
          </View>
          <View style={{ flex: 10, minWidth: 0, gap: space[3] }}>
            <Skeleton width={140} height={22} />
            {document}
          </View>
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          {grid}
          {phone ? null : document}
        </View>
      )}
    </View>
  );
}

export function PackScreen() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const pack = usePack(id ?? '');
  // The managers came from Report → Stages; everyone else who reads a sent pack finds it in Reports → Sent.
  const shared = pack.data?.view === 'shared';
  const back = shared ? (
    <PageBack label={`${t.m.reports.page.title} · ${t.m.reports.page.views.sent}`} onPress={() => router.navigate('/report/reports?view=sent')} style={{ marginBottom: space[3] }} />
  ) : (
    <PageBack label={t.m.nav.stages} onPress={() => router.navigate('/report/stages')} style={{ marginBottom: space[3] }} />
  );
  if (pack.isPending) return <PackSkeleton />;
  if (!pack.data) {
    // Refused, not failed: a pack the reader may not open (not shared, or its project archived, which ends a party's access).
    const refused = ['NOT_FOUND', 'notFound', 'FORBIDDEN', 'notAllowed'].includes(errorCode(pack.error) ?? '');
    return (
      <View>
        {back}
        {refused ? <EmptyState icon={LockSimpleIcon} title={t.m.closure.items.notHere} body={t.m.closure.items.notHereBody} /> : <ErrorState message={t.m.closure.items.failed} onRetry={() => void pack.refetch()} detail={pack.error?.message} />}
      </View>
    );
  }
  return (
    <View>
      {back}
      {pack.data.view === 'manager' ? <ManagerView pack={pack.data} /> : <SharedView pack={pack.data} />}
    </View>
  );
}

function ManagerView({ pack }: { pack: ManagerPack }) {
  const t = useTheme();
  const w = t.m.closure;
  const client = useTRPCClient();
  const toast = useToast();
  const router = useRouter();
  const refresh = useClosureRefresh();
  const { project } = useSession();
  const layout = t.layout;
  const draft = pack.state === 'draft';
  const [dialog, setDialog] = useState<Dialog>(null);
  const [view, setView] = useState<'items' | 'document'>(draft ? 'items' : 'document');
  const [language, setLanguage] = useState<'en' | 'ar'>(pack.documents.some((d) => d.language === t.locale) ? t.locale : (pack.documents[0]!.language as 'en' | 'ar'));
  const doc = pack.documents.find((d) => d.language === language) ?? pack.documents[0]!;
  const openRecord = useOpenRecord(pack);
  const a = pack.actions;
  const reopen = useMutation({
    mutationFn: () => client.closurePack.reopen.mutate({ id: pack.id, version: pack.version }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  const cancel = useMutation({
    mutationFn: () => client.closurePack.cancel.mutate({ id: pack.id, version: pack.version }),
    onSuccess: async () => {
      await refresh();
      setDialog(null);
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  const again = useMutation({
    mutationFn: () => client.closurePack.prepareFrom.mutate({ id: pack.id }),
    onSuccess: async (made) => {
      await refresh();
      router.push(`/report/stages/closure/${made.id}`);
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  const title = packTitle(t.locale, { number: pack.number, party: pack.party });
  // Nothing to hand over yet: no item, whatever its milestones. Documents is where that changes.
  const nothing = draft && pack.counts.items === 0;
  // A pack the party returned, or one cancelled, is not handed over again: no export, package or link.
  const closed = pack.state === 'returned' || pack.state === 'cancelled';
  const main = nothing
    ? { label: w.items.openDocuments, icon: ArchiveIcon, onPress: () => router.push('/plan/documents') }
    : a.approve
      ? { label: w.approve.action, icon: CheckIcon, onPress: () => setDialog('approve') }
      : a.markSent
        ? { label: w.send.action, icon: PaperPlaneTiltIcon, onPress: () => setDialog('send') }
        : a.prepareFrom
          ? { label: w.answer.again, icon: HandshakeIcon, onPress: () => again.mutate(), disabled: again.isPending }
          : undefined;

  const documentPart = (
    <View style={{ gap: space[3] }}>
      {pack.documents.length > 1 ? <LanguageChoice value={language} onChange={setLanguage} /> : null}
      <DocumentView doc={doc} pack={pack} onOpen={openRecord} onEditLetter={() => setDialog('letter')} onAnswerBy={() => setDialog('answerBy')} onAddEntry={() => setDialog('entries')} />
    </View>
  );
  const itemsPart = <ItemsView pack={pack} documentsInHeader={nothing} />;
  const panel = (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {w.history.title}
        </Text>
        <Text variant="footnote" tone="muted">
          {interpolate(w.history.prepared, { date: formatDate(t.locale, pack.preparedOn, 'long'), name: pack.preparedBy })}
        </Text>
        {pack.preparedFrom ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.history.preparedFrom, { k: pack.preparedFrom })}
          </Text>
        ) : null}
        {pack.approvedOn ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.history.approved, { date: formatDate(t.locale, pack.approvedOn, 'long'), name: pack.approvedBy ?? '' })}
          </Text>
        ) : null}
        {pack.sentOn ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.history.sent, { date: formatDate(t.locale, pack.sentOn, 'long'), people: pack.recipients.map((r) => r.name).join(t.locale === 'ar' ? '، ' : ', ') })}
          </Text>
        ) : null}
        {pack.sharedWith.length > 0 ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.history.readers, { roles: pack.sharedWith.map((r) => w.readers[r as 'team' | 'sponsor' | 'observer']).join(t.locale === 'ar' ? '، ' : ', ') })}
          </Text>
        ) : null}
        <View style={{ gap: space[2], alignItems: 'stretch' }}>
          {nothing && a.approve ? <Button label={w.approve.action} icon={CheckIcon} onPress={() => setDialog('approve')} /> : null}
          {a.export && !closed ? <Button label={w.export.action} icon={DownloadSimpleIcon} onPress={() => setDialog('export')} /> : null}
          {a.export && !closed ? <Button label={w.package.action} icon={PackageIcon} onPress={() => setDialog('package')} /> : null}
          {(a.link || pack.state !== 'draft') && !closed ? <Button label={w.link.action} icon={LinkSimpleIcon} onPress={() => setDialog('link')} /> : null}
          {a.recordAnswer ? <Button label={w.answer.record} icon={SignatureIcon} onPress={() => setDialog('record')} /> : null}
          {a.attachCopy ? <Button label={w.answer.attachCopy} onPress={() => setDialog('copy')} /> : null}
          {a.reopen ? <Button label={w.approve.reopen} variant="quiet" loading={reopen.isPending} onPress={() => reopen.mutate()} /> : null}
          {a.cancel ? <Button label={w.approve.cancel} variant="quiet" onPress={() => setDialog('cancel')} /> : null}
        </View>
      </View>
    </Card>
  );

  let body: ReactNode;
  if (layout === 'phone') {
    body = (
      <View style={{ gap: space[4] }}>
        {draft ? (
          <Segmented<'items' | 'document'>
            label={w.views.label}
            value={view}
            onChange={setView}
            views
            segments={[
              { value: 'items', label: w.views.items },
              { value: 'document', label: w.views.document },
            ]}
          />
        ) : null}
        {draft && view === 'items' ? itemsPart : documentPart}
        {panel}
      </View>
    );
  } else if (draft) {
    body =
      layout === 'desktop' ? (
        <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
          <View style={{ flex: 11, minWidth: 0, gap: space[3] }}>
            <Text variant="title2" level={2}>
              {w.views.items}
            </Text>
            {itemsPart}
          </View>
          <View style={{ flex: 10, minWidth: 0, gap: space[3] }}>
            <Text variant="title2" level={2}>
              {w.views.document}
            </Text>
            {documentPart}
            {panel}
          </View>
        </View>
      ) : (
        <View style={{ gap: space[5] }}>
          <Text variant="title2" level={2}>
            {w.views.items}
          </Text>
          {itemsPart}
          <Text variant="title2" level={2}>
            {w.views.document}
          </Text>
          {documentPart}
          {panel}
        </View>
      );
  } else {
    body =
      layout === 'desktop' ? (
        <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0 }}>{documentPart}</View>
          <View style={{ width: 320 }}>{panel}</View>
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          {panel}
          {documentPart}
        </View>
      );
  }

  return (
    <>
      <PageHeader title={title} main={main} action={<Status tone={PACK_STATE_TONE[pack.state as PackState]} label={w.states[pack.state]} />} />
      <View style={{ gap: space[4] }}>
        <Text variant="title2" level={2} role="status" testID="pack-sentence">
          {managerSentence(t.locale, pack)}
        </Text>
        {draft && pack.flagged.length > 0 ? (
          <Notice tone="warning">{interpolate(w.approve.flagged, { list: pack.flagged.map((f) => (t.locale === 'ar' ? setApart(f.title) : f.title)).join(t.locale === 'ar' ? '، ' : ', ') })}</Notice>
        ) : null}
        {pack.archived && pack.state === 'sent' ? <Notice>{w.answer.archived}</Notice> : null}
        {body}
      </View>
      {dialog === 'approve' ? <ApproveSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'answerBy' ? <AnswerBySheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'letter' ? <LetterSheet pack={pack} language={language} onClose={() => setDialog(null)} /> : null}
      {dialog === 'entries' ? <EntriesSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'export' ? <ExportSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'package' ? <PackageSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'link' ? <LinkSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'send' ? <SendSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'record' ? <RecordAnswerSheet pack={pack} onClose={() => setDialog(null)} /> : null}
      {dialog === 'copy' && project ? (
        <AddFileSheet
          open
          onClose={() => {
            setDialog(null);
            void refresh();
          }}
          projectId={project.id}
          mode={{ kind: 'signed', of: { id: pack.id, label: title } }}
          parties={[]}
          projectTags={[]}
          orgTags={[]}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === 'cancel'}
        title={w.approve.cancel}
        body={w.approve.cancelBody}
        confirmLabel={w.approve.cancel}
        destructive
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setDialog(null)}
      />
    </>
  );
}

/** Why an item did not download, as the route said it: changed, gone, or its copy could not be printed. */
function itemDownloadError(w: ReturnType<typeof useTheme>['m']['closure'], error: unknown, org: string): string {
  const status = Number(/status (\d+)/.exec(error instanceof Error ? error.message : '')?.[1] ?? 0);
  if (status === 409) return interpolate(w.linkPage.itemChanged, { org });
  if (status === 410) return interpolate(w.linkPage.itemGone, { org });
  if (status === 422) return interpolate(w.linkPage.itemUnprintable, { org });
  return w.errors.generic;
}

function SharedView({ pack }: { pack: SharedPack }) {
  const t = useTheme();
  const w = t.m.closure;
  const toast = useToast();
  const [language, setLanguage] = useState<'en' | 'ar'>(pack.documents.some((d) => d.language === t.locale) ? t.locale : (pack.documents[0]!.language as 'en' | 'ar'));
  const [answer, setAnswer] = useState<'accept' | 'return' | null>(null);
  const doc = pack.documents.find((d) => d.language === language) ?? pack.documents[0]!;
  const org = t.locale === 'ar' ? setApart(pack.organisation) : pack.organisation;
  const on = pack.outcome?.on ?? '';
  // The party's own representative reads who handed it over and by when to answer; other readers, where it went.
  const forParty = pack.isParty && pack.state === 'sent';
  const sentence =
    pack.state === 'sent'
      ? forParty
        ? packToPartySentence(t.locale, { org: pack.organisation, sentOn: pack.sentOn, answerBy: pack.answerBy })
        : packSentence(t.locale, { state: 'sent', party: pack.party, sentOn: pack.sentOn, answerBy: pack.answerBy })
      : pack.state === 'returned'
        ? packSentence(t.locale, { state: 'returned', on, party: pack.party, reason: pack.outcome?.reason ?? '' })
        : pack.state === 'accepted'
          ? packSentence(t.locale, { state: 'accepted', on, name: pack.outcome?.by ?? '' })
          : interpolate(w.sentence.signed, { date: formatDate(t.locale, on, 'long') });
  return (
    <>
      <PageHeader
        title={packTitle(t.locale, { number: pack.number, party: pack.party })}
        action={<Status tone={PACK_STATE_TONE[pack.state]} label={forParty ? w.awaitingYou : w.states[pack.state]} />}
      />
      <View style={{ gap: space[4] }}>
        <Text variant="title2" level={2} role="status" testID="pack-sentence">
          {sentence}
        </Text>
        {pack.canAnswer ? (
          <Card padding={space[5]}>
            <View style={{ gap: space[3] }} testID="pack-answer">
              <Text variant="headline" level={2}>
                {w.answer.question}
              </Text>
              <Text variant="body" tone="muted">
                {interpolate(w.answer.explainer, { org })}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                <Button label={w.answer.accept} variant="primary" icon={CheckIcon} onPress={() => setAnswer('accept')} />
                <Button label={w.answer.ret} onPress={() => setAnswer('return')} />
              </View>
            </View>
          </Card>
        ) : null}
        {pack.isParty && pack.archived ? <Notice>{w.answer.archived}</Notice> : null}
        <Card padding={space[5]}>
          <View style={{ gap: space[3] }}>
            <Text variant="headline" level={2}>
              {w.linkPage.items}
            </Text>
            <PackPdf files={pack.files} onDownload={(url) => void openFileLink(url).catch(() => toast.error(w.errors.generic))} />
            <View role="list" style={{ gap: space[2] }}>
              {pack.items.map((i) => {
                const name = i.description && i.type === 'file' && /photo|image/.test(i.kind) ? i.description : packItemShownName(t.locale, { type: i.type, title: i.title, kind: i.kind, label: i.label });
                return (
                  <View key={i.id} role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', minHeight: 44 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body" autoDirection>
                        {name}
                      </Text>
                      <Text variant="footnote" tone="muted">
                        {`${packItemShownKind(t.locale, { type: i.type, kind: i.kind })} · ${formatDate(t.locale, i.datedOn, 'medium')}`}
                      </Text>
                      {i.state !== 'ready' ? (
                        <View style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }} testID={`pack-item-${i.state}`}>
                          <Icon icon={WarningIcon} size={14} color={t.c.amberEdge} />
                          <Text variant="footnote" style={{ color: t.c.amberEdge, flexShrink: 1 }}>
                            {interpolate(i.state === 'gone' ? w.linkPage.itemGone : w.linkPage.itemChanged, { org })}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {i.state === 'ready' ? (
                      <Button
                        label={w.linkPage.downloadShort}
                        aria-label={interpolate(w.linkPage.download, { title: name })}
                        icon={DownloadSimpleIcon}
                        size="small"
                        onPress={() => void openFileLink(i.url).catch((e: unknown) => toast.error(itemDownloadError(w, e, org)))}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        </Card>
        {pack.documents.length > 1 ? <LanguageChoice value={language} onChange={setLanguage} /> : null}
        <DocumentView doc={doc} pack={null} />
      </View>
      {answer ? <PartyAnswerSheet packId={pack.id} mode={answer} onClose={() => setAnswer(null)} /> : null}
    </>
  );
}
