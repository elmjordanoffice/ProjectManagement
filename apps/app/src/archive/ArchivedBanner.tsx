/**
 * The line every space of an archived project carries (docs/knowledge-and-archive.md section 10.2):
 * "Archived on 10 March 2027 · Hana Aziz. Read-only." In words, with no colour to read.
 */
import { View } from 'react-native';
import { archivedBanner } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useInOrganisation } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Text } from '../ui';
import { ArchiveIcon } from '../ui/icons';

export function ArchivedBanner() {
  const t = useTheme();
  const { project } = useSession();
  const inOrganisation = useInOrganisation();
  if (!project?.archivedOn || inOrganisation) return null;
  return (
    <View
      role="status"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        paddingVertical: space[2],
        paddingHorizontal: space[3],
        marginBottom: space[4],
        borderRadius: radius.m,
        borderWidth: 1,
        borderColor: t.c.controlLine,
        backgroundColor: t.c.fill,
      }}
    >
      <Icon icon={ArchiveIcon} size={16} color={t.c.ink} />
      <Text variant="footnote" weight="600">
        {archivedBanner(t.locale, { on: project.archivedOn, by: project.archivedBy })}
      </Text>
    </View>
  );
}
