import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { interpolate, pluralise } from '@almodeer/i18n';
import { errorCode, useTRPC } from '../../../src/lib/trpc';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Icon, PageHeader, PageSkeleton, Tag, Text, TextField, domProps } from '../../../src/ui';
import { ArrowLeftIcon, LockSimpleIcon, MagnifyingGlassIcon } from '../../../src/ui/icons';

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
  const { documentId, passage } = useLocalSearchParams<{ documentId: string; passage?: string }>();
  const doc = useQuery(trpc.projects.document.queryOptions({ documentId }));
  const [query, setQuery] = useState('');
  const q = query.trim();

  const shown = useMemo(
    () => (doc.data?.passages ?? []).filter((p) => !q || `${p.clauseRef ?? ''} ${p.heading ?? ''} ${p.text}`.toLocaleLowerCase().includes(q.toLocaleLowerCase())),
    [doc.data, q],
  );

  // Arriving from a search result: bring that passage into view.
  useEffect(() => {
    if (!passage || !doc.data || typeof document === 'undefined') return;
    document.getElementById(`passage-${passage}`)?.scrollIntoView({ block: 'center' });
  }, [passage, doc.data]);

  const back = <Button label={t.m.nav.sources} icon={ArrowLeftIcon} iconDirectional variant="quiet" size="small" onPress={() => router.navigate('/sources')} />;

  if (doc.isPending) return <PageSkeleton rows={6} />;
  if (!doc.data) {
    return (
      <View style={{ gap: space[4] }}>
        {back}
        {errorCode(doc.error) === 'notFound' ? (
          <EmptyState title={t.m.common.notFound} body={t.m.sources.emptyBody} />
        ) : (
          <ErrorState onRetry={() => void doc.refetch()} detail={doc.error?.message} />
        )}
      </View>
    );
  }

  const d = doc.data;
  const lang = d.language;
  return (
    <View style={{ gap: space[2] }}>
      {back}
      <PageHeader
        title={d.title}
        subtitle={[t.m.documentKinds[d.kind], d.pageCount ? pluralise(t.locale, t.m.sources.pages, d.pageCount) : null].filter(Boolean).join(' · ')}
      />
      {d.access !== 'content' ? (
        <EmptyState icon={LockSimpleIcon} title={t.m.sources.notShared} body={t.m.sources.metadataOnly} />
      ) : (
        <View style={{ gap: space[4] }}>
          <View style={{ maxWidth: 420 }}>
            <TextField
              label={t.m.sources.filter}
              labelHidden
              placeholder={t.m.sources.filter}
              value={query}
              onChangeText={setQuery}
              leading={<Icon icon={MagnifyingGlassIcon} size={16} color={t.c.inkMuted} />}
              inputMode="search"
            />
          </View>
          {shown.length === 0 ? (
            <Text variant="body" tone="muted" role="status">
              {interpolate(t.m.sources.noMatches, { query: q })}
            </Text>
          ) : (
            <View role="list" style={{ gap: space[3] }}>
              {shown.map((p) => {
                const target = p.id === passage;
                return (
                  <View key={p.id} role="listitem" {...domProps({ id: `passage-${p.id}` })}>
                    <Card style={target ? { borderColor: t.c.ink, borderWidth: 2, padding: space[4] - 1 } : undefined}>
                      <View style={{ gap: space[2], maxWidth: 760 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
                          <Tag label={p.clauseRef ? interpolate(t.m.sources.clause, { ref: p.clauseRef }) : t.m.sources.opening} />
                          <Text variant="footnote" tone="muted" tabular>
                            {interpolate(t.m.sources.page, { page: p.page })}
                          </Text>
                        </View>
                        {p.heading ? (
                          <Text variant="headline" lang={lang}>
                            {p.heading}
                          </Text>
                        ) : null}
                        <Text variant="body" lang={lang} selectable>
                          {split(p.text, q).map((part, i) =>
                            part.match ? (
                              <Text
                                key={i}
                                variant="body"
                                lang={lang}
                                style={{ backgroundColor: t.c.fill, textDecorationLine: 'underline', borderRadius: radius.xs }}
                              >
                                {part.text}
                              </Text>
                            ) : (
                              part.text
                            ),
                          )}
                        </Text>
                      </View>
                    </Card>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
