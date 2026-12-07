import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { pluralise } from '@almodeer/i18n';
import { useManages } from '../../../src/living/data';
import { OutgoingList } from '../../../src/living/OutgoingList';
import { useDocuments, useReadingState } from '../../../src/screens/hooks';
import { DocumentState } from '../../../src/screens/reading/DocumentState';
import { ReadingPanel } from '../../../src/screens/reading/ReadingPanel';
import { UploadSheet } from '../../../src/screens/reading/UploadSheet';
import { useSession } from '../../../src/state/session';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { Bento, BentoItem, Button, EmptyState, ErrorState, Icon, PageHeader, PageSkeleton, Reveal, Segmented, Tag, Text, Tile, web } from '../../../src/ui';
import { FilesIcon, LockSimpleIcon, UploadSimpleIcon } from '../../../src/ui/icons';


type DocumentsView = 'sources' | 'outgoing' | 'sent';

const LINES = [0.92, 0.78, 0.86, 0.6, 0.9, 0.7, 0.82, 0.5];

/** A small sheet of paper standing in for the document. Decorative; blurred when its text is not shared. */
function Paper({ locked, index }: { locked: boolean; index: number }) {
  const t = useTheme();
  const dark = t.appearance === 'dark';
  const sheet = dark ? '#3A3A3C' : '#FFFFFF';
  return (
    <View
      aria-hidden
      style={{
        height: 150,
        borderRadius: radius.m,
        backgroundColor: t.c.surface,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      <View
        style={{
          width: '62%',
          height: 128,
          marginBottom: -12,
          borderTopStartRadius: 8,
          borderTopEndRadius: 8,
          backgroundColor: sheet,
          padding: space[4],
          gap: 7,
          boxShadow: dark ? '0 10px 30px rgba(0,0,0,0.5)' : '0 10px 30px rgba(0,0,0,0.14)',
          transform: [{ rotate: `${index % 2 === 0 ? -2 : 2}deg` }, { translateY: 4 }],
        }}
      >
        <View
          style={{
            width: '45%',
            height: 7,
            borderRadius: 4,
            backgroundColor: t.c.ink,
            opacity: 0.7,
          }}
        />
        <View style={[{ gap: 6 }, locked ? web({ filter: 'blur(2.5px)' }) : null]}>
          {LINES.map((w, i) => (
            <View
              key={i}
              style={{
                width: `${w * 100}%`,
                height: 4,
                borderRadius: 2,
                backgroundColor: t.c.controlLine,
                opacity: dark ? 0.9 : 0.45,
              }}
            />
          ))}
        </View>
      </View>
      {locked ? (
        <View
          style={{
            position: 'absolute',
            top: space[3],
            end: space[3],
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: t.c.button,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={LockSimpleIcon} size={16} color={t.c.onButton} weight="bold" />
        </View>
      ) : null}
    </View>
  );
}

/**
 * The documents the project is built on, including ones the person can see exist but cannot read.
 * The project manager also adds documents here and asks Deputy to read them. Beside them: the
 * documents that leave the project, all of them for the managers and those sent and shared with
 * them for everyone else.
 */
export default function Sources() {
  const t = useTheme();
  const router = useRouter();
  const { project } = useSession();
  const documents = useDocuments();
  const reading = useReadingState();
  const params = useLocalSearchParams<{ add?: string; view?: string }>();
  const canManage = reading.data?.canManage === true;
  const manages = useManages();
  // The managers see every outgoing document; everyone else the ones sent and shared with them.
  const other: DocumentsView = manages ? 'outgoing' : 'sent';
  const view: DocumentsView = params.view === other ? other : 'sources';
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
        label={t.m.outgoing.viewsLabel}
        value={view}
        segments={(['sources', other] as const).map((v) => ({ value: v, label: t.m.outgoing.views[v] }))}
        onChange={(v) => router.setParams({ view: v === 'sources' ? undefined : v })}
      />
    </View>
  );
  if (view !== 'sources') {
    return (
      <View>
        <PageHeader title={t.m.documents.title} subtitle={t.m.documents.intro} />
        {views}
        <OutgoingList view={view} />
      </View>
    );
  }
  if (documents.isPending) return <PageSkeleton rows={2} />;
  if (!documents.data) return <ErrorState onRetry={() => void documents.refetch()} detail={documents.error?.message} />;
  const docs = documents.data;
  const hasContract = docs.some((d) => d.kind === 'contract' && d.status !== 'refused' && d.status !== 'failed');
  const add = () => setAdding(true);
  return (
    <View>
      <PageHeader
        eyebrow={pluralise(t.locale, t.m.documents.documents, docs.length)}
        title={t.m.documents.title}
        subtitle={t.m.documents.intro}
        action={canManage && docs.length > 0 ? <Button label={t.m.documents.add} icon={UploadSimpleIcon} onPress={add} /> : undefined}
      />
      {views}
      {canManage && reading.data && docs.length > 0 ? (
        <View style={{ marginBottom: space[6] }}>
          <ReadingPanel state={reading.data} />
        </View>
      ) : null}
      {docs.length === 0 ? (
        canManage ? (
          <EmptyState icon={FilesIcon} title={t.m.documents.emptyManagerTitle} body={t.m.documents.emptyManagerBody} action={{ label: t.m.documents.add, onPress: add }} />
        ) : (
          <EmptyState icon={FilesIcon} title={t.m.documents.emptyTitle} body={t.m.documents.emptyBody} />
        )
      ) : (
        <View role="list">
          <Bento minColumn={280}>
            {docs.map((d, i) => {
              const readable = d.access === 'content';
              const parsed = d.status === 'parsed';
              const facts = [
                t.m.documentKinds[d.kind],
                d.pageCount ? pluralise(t.locale, t.m.documents.pages, d.pageCount) : null,
                !readable ? t.m.documents.notShared : parsed ? pluralise(t.locale, t.m.documents.passages, d.passageCount) : null,
              ].filter(Boolean);
              return (
                <BentoItem key={d.id}>
                  <View role="listitem" style={{ flex: 1 }}>
                    <Reveal order={i} style={{ flex: 1 }}>
                      <Tile href={`/documents/${d.id}`} padding={space[3]} style={{ flex: 1 }}>
                        <Paper locked={!readable} index={i} />
                        <View
                          style={{
                            gap: space[2],
                            padding: space[3],
                            paddingTop: space[4],
                          }}
                        >
                          {d.language !== t.locale ? (
                            <View style={{ flexDirection: 'row' }}>
                              <Tag label={d.language === 'en' ? 'English' : 'العربية'} lang={d.language} outline />
                            </View>
                          ) : null}
                          <Text variant="headline" lang={d.language} autoDirection>
                            {d.title}
                          </Text>
                          <Text variant="footnote" tone="muted">
                            {facts.join(' · ')}
                          </Text>
                          <DocumentState doc={d} />
                        </View>
                      </Tile>
                    </Reveal>
                  </View>
                </BentoItem>
              );
            })}
          </Bento>
        </View>
      )}
      {canManage && project ? <UploadSheet open={adding} onClose={() => setAdding(false)} projectId={project.id} hasContract={hasContract} /> : null}
    </View>
  );
}
