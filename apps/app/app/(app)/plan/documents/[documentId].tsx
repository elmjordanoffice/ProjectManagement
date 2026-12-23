import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { interpolate, pluralise } from '@almodeer/i18n';
import { openFileLink } from '../../../../src/lib/files';
import { asksForFile } from '../../../../src/lib/query';
import { errorCode, useTRPC } from '../../../../src/lib/trpc';
import { markContractOpened } from '../../../../src/overview/contractOpened';
import { DocumentState } from '../../../../src/screens/reading/DocumentState';
import { FilePage } from '../../../../src/archive/FilePage';
import { KeepScanInstead } from '../../../../src/archive/KeepScanInstead';
import { useSession } from '../../../../src/state/session';
import { useTheme } from '../../../../src/theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Icon, PageBack, PageHeader, PageSkeleton, Tag, Text, TextField, domProps, useToast } from '../../../../src/ui';
import { DownloadSimpleIcon, LockSimpleIcon, MagnifyingGlassIcon } from '../../../../src/ui/icons';

/** Splits text around every case-insensitive occurrence of the query, so matches can be marked. */
function split(text: string, query: string): { text: string; match: boolean }[] {
  if (!query) return [{ text, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  const lower = text.toLocaleLowerCase();
  const q = query.toLocaleLowerCase();
  let from = 0;
  for (let at = lower.indexOf(q); at !== -1; at = lower.indexOf(q, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + q.length), match: true });
    from = at + q.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}

/** One source document, passage by passage, with its clause references and pages. */
export default function DocumentScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { documentId, passage, quote } = useLocalSearchParams<{
    documentId: string;
    passage?: string;
    /** The words an answer quoted from the passage, marked in it (docs/knowledge-and-archive.md section 18.4). */
    quote?: string;
  }>();
  const toast = useToast();
  const { me } = useSession();
  const doc = useQuery(
    trpc.projects.document.queryOptions(
      { documentId },
      { refetchInterval: (q) => (q.state.data?.status === 'uploaded' || q.state.data?.status === 'parsing' ? 2000 : false) },
    ),
  );
  const download = useMutation(
    trpc.projects.fileLink.mutationOptions({
      meta: asksForFile,
      // The link can still be refused (it expired, or access changed since it was made), and on the web that is only known once the file is fetched.
      onSuccess: (link) => openFileLink(link.path).catch(() => toast.error(t.m.documents.downloadFailed)),
      onError: () => toast.error(t.m.documents.downloadFailed),
    }),
  );
  const [query, setQuery] = useState('');
  const q = query.trim();

  const shown = useMemo(
    () =>
      (doc.data?.passages ?? []).filter(
        (p) => !q || `${p.clauseRef ?? ''} ${p.heading ?? ''} ${p.text}`.toLocaleLowerCase().includes(q.toLocaleLowerCase()),
      ),
    [doc.data, q],
  );

  // Once the person has the contract's text in front of them, the Overview stops offering "Read the contract".
  const contractShown = doc.data?.kind === 'contract' && doc.data.access === 'content' ? doc.data.id : null;
  useEffect(() => {
    if (contractShown) markContractOpened(me.user.id, contractShown);
  }, [contractShown, me.user.id]);

  // Arriving from a search result: bring that passage into view.
  useEffect(() => {
    if (!passage || !doc.data || typeof document === 'undefined') return;
    document.getElementById(`passage-${passage}`)?.scrollIntoView({ block: 'center' });
  }, [passage, doc.data]);

  const back = <PageBack label={t.m.nav.documents} onPress={() => router.navigate('/plan/documents')} />;

  if (doc.isPending) return <PageSkeleton rows={6} />;
  if (!doc.data) {
    return (
      <View style={{ gap: space[4] }}>
        {back}
        {errorCode(doc.error) === 'notFound' ? (
          <EmptyState title={t.m.common.notFound} body={t.m.documents.emptyBody} />
        ) : (
          <ErrorState onRetry={() => void doc.refetch()} detail={doc.error?.message} />
        )}
      </View>
    );
  }

  const d = doc.data;
  // A file kept in the archive, a scan or a picture among them, has a page of its own: its preview, versions and details.
  if (d.purpose === 'archive' || d.status === 'stored') return <FilePage id={d.id} />;
  const state = { ...d, status: d.status as Exclude<typeof d.status, 'stored'> };
  const lang = d.language;
  const wide = t.layout !== 'phone';
  return (
    <View style={{ gap: space[2] }}>
      {back}
      <PageHeader
        fact={[
          t.m.documentKinds[d.kind],
          d.pageCount ? pluralise(t.locale, t.m.documents.pages, d.pageCount) : null,
          d.access === 'content' ? pluralise(t.locale, t.m.documents.passages, d.passages.length) : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        title={d.title}
        action={
          d.hasFile && d.access === 'content' ? (
            <Button label={t.m.documents.download} icon={DownloadSimpleIcon} onPress={() => download.mutate({ documentId: d.id })} loading={download.isPending} />
          ) : undefined
        }
      />
      {d.access !== 'content' ? (
        <EmptyState icon={LockSimpleIcon} title={t.m.documents.notShared} body={t.m.documents.metadataOnly} />
      ) : d.status !== 'parsed' ? (
        <Card>
          <DocumentState doc={state} />
          {d.status === 'refused' && d.refusalReason === 'scanned' ? <KeepScanInstead id={d.id} version={d.version} /> : null}
        </Card>
      ) : (
        <View style={{ gap: space[4] }}>
          {d.word ? (
            <Text variant="footnote" tone="muted">
              {t.m.archive.file.textOnly}
            </Text>
          ) : null}
          <View style={{ maxWidth: 420 }}>
            <TextField
              label={t.m.documents.filter}
              labelHidden
              placeholder={t.m.documents.filter}
              value={query}
              onChangeText={setQuery}
              leading={<Icon icon={MagnifyingGlassIcon} size={16} color={t.c.inkMuted} />}
              inputMode="search"
            />
          </View>
          {shown.length === 0 ? (
            <Text variant="body" tone="muted" role="status">
              {interpolate(t.m.documents.noMatches, { query: q })}
            </Text>
          ) : (
            <Card padding={0}>
              <View role="list">
                {shown.map((p, i) => {
                  const target = p.id === passage;
                  return (
                    <View
                      key={p.id}
                      role="listitem"
                      {...domProps({ id: `passage-${p.id}` })}
                      style={{
                        flexDirection: wide ? 'row' : 'column',
                        gap: wide ? space[6] : space[2],
                        paddingVertical: space[5],
                        paddingHorizontal: wide ? space[8] : space[5],
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderTopColor: t.c.cardEdge,
                        backgroundColor: target ? t.c.surface : 'transparent',
                        borderStartWidth: 3,
                        borderStartColor: target ? t.c.selectionFill : 'transparent',
                      }}
                    >
                      <View
                        style={{
                          width: wide ? 120 : undefined,
                          flexDirection: wide ? 'column' : 'row',
                          alignItems: wide ? 'flex-start' : 'center',
                          gap: space[2],
                        }}
                      >
                        <Tag
                          label={
                            p.clauseRef
                              ? interpolate(t.m.documents.clause, {
                                  ref: p.clauseRef,
                                })
                              : t.m.documents.opening
                          }
                        />
                        <Text variant="caption" tone="muted" tabular>
                          {interpolate(t.m.documents.page, { page: p.page })}
                        </Text>
                      </View>
                      <View
                        style={{
                          flex: wide ? 1 : undefined,
                          gap: space[2],
                          maxWidth: 680,
                        }}
                      >
                        {p.heading ? (
                          <Text variant="headline" lang={lang}>
                            {p.heading}
                          </Text>
                        ) : null}
                        <Text variant="body" lang={lang} selectable style={{ lineHeight: lang === 'ar' ? 30 : 25 }}>
                          {split(p.text, q || (target ? (quote ?? '') : '')).map((part, j) =>
                            part.match ? (
                              <Text
                                key={j}
                                variant="body"
                                lang={lang}
                                style={{
                                  backgroundColor: t.c.fill,
                                  textDecorationLine: 'underline',
                                  borderRadius: radius.xs,
                                }}
                              >
                                {part.text}
                              </Text>
                            ) : (
                              part.text
                            ),
                          )}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>
          )}
        </View>
      )}
    </View>
  );
}
