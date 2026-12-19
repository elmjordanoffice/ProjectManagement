import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useManages } from '../../../../src/living/data';
import { ShowAsList, useShowAsList } from '../../../../src/ui/ShowAsList';
import { ThumbnailGrid } from '../../../../src/visuals';
import { OutgoingList } from '../../../../src/living/OutgoingList';
import { useDocuments, useReadingState } from '../../../../src/screens/hooks';
import { FilesView } from '../../../../src/archive/FilesView';
import { DocumentState } from '../../../../src/screens/reading/DocumentState';
import { tileState } from '../../../../src/screens/reading/tileState';
import { ReadingPanel } from '../../../../src/screens/reading/ReadingPanel';
import { UploadSheet } from '../../../../src/screens/reading/UploadSheet';
import { useSession } from '../../../../src/state/session';
import { useTheme } from '../../../../src/theme/ThemeProvider';
import { Card, EmptyState, ErrorState, Icon, PageHeader, PageSkeleton, PressLink, Segmented, Tag, Text } from '../../../../src/ui';
import { FileTextIcon, FilesIcon, LockSimpleIcon, UploadSimpleIcon } from '../../../../src/ui/icons';

type DocumentItem = AppRouterOutputs['projects']['documents'][number];

type DocumentsView = 'files' | 'reading' | 'outgoing' | 'sent';

/** What a document is: its kind, its pages, and its passages, or that its text is not shared with the reader. */
function kindLine(t: ReturnType<typeof useTheme>, doc: DocumentItem): string[] {
  return [
    t.m.documentKinds[doc.kind],
    doc.pageCount ? pluralise(t.locale, t.m.documents.pages, doc.pageCount) : null,
    doc.access !== 'content' ? t.m.documents.notShared : doc.status === 'parsed' ? pluralise(t.locale, t.m.documents.passages, doc.passageCount) : null,
  ].filter((part): part is string => !!part);
}

/**
 * One document as a compact row (UX-65): what it is, its title, its pages and passages, how many
 * of the facts read from it are confirmed, and when Deputy last read it. A file whose text is not
 * shared with the reader carries a lock in place of the page icon.
 */
function DocumentRow({ doc }: { doc: DocumentItem }) {
  const t = useTheme();
  const readable = doc.access === 'content';
  const facts = [
    ...kindLine(t, doc),
    doc.facts.total > 0 ? pluralise(t.locale, t.m.documents.factsConfirmed, doc.facts.total, { confirmed: formatNumber(t.locale, doc.facts.confirmed) }) : null,
    doc.readAt ? interpolate(t.m.documents.readOn, { date: formatDate(t.locale, doc.readAt, 'medium', 'local') }) : null,
  ].filter(Boolean);
  return (
    <PressLink
      href={`/plan/documents/${doc.id}`}
      ring="inner"
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: space[3],
        minHeight: 56,
        paddingHorizontal: space[3],
        paddingVertical: space[3],
        borderRadius: radius.s,
        backgroundColor: hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <View aria-hidden style={{ width: 36, height: 36, borderRadius: radius.s, backgroundColor: t.c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon icon={readable ? FileTextIcon : LockSimpleIcon} size={18} color={t.c.inkMuted} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Text variant="body" weight="600" lang={doc.language} autoDirection style={{ flexShrink: 1 }}>
            {doc.title}
          </Text>
          {doc.language !== t.locale ? <Tag label={doc.language === 'en' ? 'English' : 'العربية'} lang={doc.language} outline /> : null}
        </View>
        <Text variant="footnote" tone="muted">
          {facts.join(' · ')}
        </Text>
        <DocumentState doc={doc} />
      </View>
    </PressLink>
  );
}

/**
 * Plan → Documents, the archive (docs/knowledge-and-archive.md sections 3 and 4): Files, the default,
 * with every document and file of the project in one index; the contract reading, as before; and the
 * outgoing documents. Each view has its own `?view=`.
 *
 * The documents the project is built on, including ones the person can see exist but cannot read:
 * first as a grid of thumbnails, the contract's carrying where Deputy's reading stands, and one tap
 * deeper as a list with each file's pages, passages and facts (docs/redesign.md section 3). The
 * project manager also adds documents here and asks Deputy to read them. Beside them: the
 * documents that leave the project, all of them for the managers and those sent and shared with
 * them for everyone else.
 */
export default function Documents() {
  const t = useTheme();
  const router = useRouter();
  const { project } = useSession();
  const documents = useDocuments();
  const reading = useReadingState();
  const params = useLocalSearchParams<{ add?: string; view?: string }>();
  const asList = useShowAsList();
  const canManage = reading.data?.canManage === true;
  const manages = useManages();
  // The managers see every outgoing document; everyone else the ones sent and shared with them.
  const other: DocumentsView = manages ? 'outgoing' : 'sent';
  const view: DocumentsView = params.view === other ? other : params.view === 'reading' ? 'reading' : 'files';
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (params.add === '1' && canManage) {
      setAdding(true);
      router.setParams({ add: undefined });
    }
  }, [params.add, canManage, router]);

  const views = (
    <View style={{ marginTop: -space[4], marginBottom: space[6] }}>
      <Segmented
        label={t.m.archive.viewsLabel}
        value={view}
        segments={(['files', 'reading', other] as const).map((v) => ({ value: v, label: t.m.archive.views[v] }))}
        onChange={(v) => router.setParams({ view: v === 'files' ? undefined : v })}
        views
      />
    </View>
  );
  if (view === 'files') return <FilesView views={views} />;
  if (view !== 'reading') {
    return (
      <View>
        <PageHeader title={t.m.documents.title} subtitle={t.m.outgoing.intros[view]} />
        {views}
        <OutgoingList view={view} />
      </View>
    );
  }
  if (documents.isPending) return <PageSkeleton rows={2} />;
  if (!documents.data) return <ErrorState onRetry={() => void documents.refetch()} detail={documents.error?.message} />;
  const docs = documents.data;
  const hasContract = docs.some((d) => d.kind === 'contract' && d.status !== 'refused' && d.status !== 'failed');
  // The contract whose thumbnail carries the reading's state: the first one that was read.
  const contractId = (docs.find((d) => d.kind === 'contract' && d.status === 'parsed') ?? docs.find((d) => d.kind === 'contract'))?.id;
  const add = () => setAdding(true);
  return (
    <View>
      <PageHeader
        eyebrow={pluralise(t.locale, t.m.documents.documents, docs.length)}
        title={t.m.documents.title}
        subtitle={t.m.documents.intro}
        // The page's one main action, in the same corner and style as Team's (UX-62); on a phone it is a button in the navigation bar.
        main={canManage && docs.length > 0 ? { label: t.m.documents.add, icon: UploadSimpleIcon, onPress: add } : undefined}
      />
      {views}
      {docs.length === 0 ? (
        canManage ? (
          <EmptyState icon={FilesIcon} title={t.m.documents.emptyManagerTitle} body={t.m.documents.emptyManagerBody} action={{ label: t.m.documents.add, onPress: add }} />
        ) : (
          <EmptyState icon={FilesIcon} title={t.m.documents.emptyTitle} body={t.m.documents.emptyBody} />
        )
      ) : (
        <View style={{ gap: space[3] }}>
          <ShowAsList list={asList} toList={t.m.documents.showList} toVisual={t.m.documents.showThumbnails} />
          {asList ? (
            <Card padding={space[1]}>
              <View role="list" aria-label={t.m.documents.title}>
                {docs.map((d, i) => (
                  <View key={d.id} role="listitem" style={i > 0 ? { borderTopWidth: 1, borderTopColor: t.c.line } : undefined}>
                    <DocumentRow doc={d} />
                  </View>
                ))}
              </View>
            </Card>
          ) : (
            <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
              <ThumbnailGrid
                title={pluralise(t.locale, t.m.documents.documents, docs.length)}
                items={docs.map((d) => ({
                  id: d.id,
                  title: d.title,
                  kind: kindLine(t, d).join(' · '),
                  state: tileState(t.locale, t.m, d, reading.data ?? null, d.id === contractId),
                  lang: d.language !== t.locale ? d.language : undefined,
                  locked: d.access !== 'content',
                }))}
                onItemPress={(id) => router.push(`/plan/documents/${id}`)}
              />
            </Card>
          )}
        </View>
      )}
      {canManage && reading.data && docs.length > 0 ? (
        <View style={{ marginTop: space[6] }}>
          <ReadingPanel state={reading.data} />
        </View>
      ) : null}
      {canManage && project ? <UploadSheet open={adding} onClose={() => setAdding(false)} projectId={project.id} hasContract={hasContract} /> : null}
    </View>
  );
}
