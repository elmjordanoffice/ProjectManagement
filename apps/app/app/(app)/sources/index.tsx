import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { pluralise } from '@almodeer/i18n';
import { useDocuments } from '../../../src/screens/hooks';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { Bento, BentoItem, EmptyState, ErrorState, Icon, PageHeader, PageSkeleton, Reveal, Tag, Text, Tile, web } from '../../../src/ui';
import { FilesIcon, LockSimpleIcon } from '../../../src/ui/icons';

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

/** The documents the project is built on, including ones the person can see exist but cannot read. */
export default function Sources() {
  const t = useTheme();
  const documents = useDocuments();
  if (documents.isPending) return <PageSkeleton rows={2} />;
  if (!documents.data) return <ErrorState onRetry={() => void documents.refetch()} detail={documents.error?.message} />;
  return (
    <View>
      <PageHeader
        eyebrow={pluralise(t.locale, t.m.sources.documents, documents.data.length)}
        title={t.m.sources.title}
        subtitle={t.m.sources.intro}
      />
      {documents.data.length === 0 ? (
        <EmptyState icon={FilesIcon} title={t.m.sources.emptyTitle} body={t.m.sources.emptyBody} />
      ) : (
        <View role="list">
          <Bento minColumn={280}>
            {documents.data.map((d, i) => {
              const readable = d.access === 'content';
              const facts = [
                t.m.documentKinds[d.kind],
                d.pageCount ? pluralise(t.locale, t.m.sources.pages, d.pageCount) : null,
                readable ? pluralise(t.locale, t.m.sources.passages, d.passageCount) : t.m.sources.notShared,
              ].filter(Boolean);
              return (
                <BentoItem key={d.id}>
                  <View role="listitem" style={{ flex: 1 }}>
                    <Reveal order={i} style={{ flex: 1 }}>
                      <Tile href={`/sources/${d.id}`} padding={space[3]} style={{ flex: 1 }}>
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
    </View>
  );
}
