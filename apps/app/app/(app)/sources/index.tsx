import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { pluralise } from '@almodeer/i18n';
import { useDocuments } from '../../../src/screens/hooks';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { Card, Divider, EmptyState, ErrorState, Icon, ListRow, PageHeader, PageSkeleton, Tag } from '../../../src/ui';
import { CaretRightIcon, FileTextIcon, FilesIcon, LockSimpleIcon } from '../../../src/ui/icons';

/** The documents the project is built on, including ones the person can see exist but cannot read. */
export default function Sources() {
  const t = useTheme();
  const documents = useDocuments();
  if (documents.isPending) return <PageSkeleton rows={2} />;
  if (!documents.data) return <ErrorState onRetry={() => void documents.refetch()} detail={documents.error?.message} />;
  return (
    <View>
      <PageHeader title={t.m.sources.title} subtitle={t.m.sources.intro} />
      {documents.data.length === 0 ? (
        <EmptyState icon={FilesIcon} title={t.m.sources.emptyTitle} body={t.m.sources.emptyBody} />
      ) : (
        <Card padding={space[1]}>
          <View role="list">
            {documents.data.map((d, i) => {
              const readable = d.access === 'content';
              const facts = [
                t.m.documentKinds[d.kind],
                d.pageCount ? pluralise(t.locale, t.m.sources.pages, d.pageCount) : null,
                readable ? pluralise(t.locale, t.m.sources.passages, d.passageCount) : t.m.sources.notShared,
              ].filter(Boolean);
              return (
                <View key={d.id} role="listitem">
                  {i > 0 ? <Divider inset={space[4] + 24 + space[3]} /> : null}
                  <ListRow
                    leading={<Icon icon={readable ? FileTextIcon : LockSimpleIcon} size={24} color={t.c.inkMuted} />}
                    title={d.title}
                    titleLang={d.language}
                    subtitle={facts.join(' · ')}
                    href={`/sources/${d.id}`}
                    trailing={
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                        {d.language !== t.locale ? <Tag label={d.language === 'en' ? 'English' : 'العربية'} lang={d.language} /> : null}
                        <Icon icon={CaretRightIcon} size={16} color={t.c.inkMuted} directional />
                      </View>
                    }
                  />
                </View>
              );
            })}
          </View>
        </Card>
      )}
    </View>
  );
}
