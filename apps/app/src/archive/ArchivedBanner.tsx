/**
 * The line every space of an archived project carries (docs/knowledge-and-archive.md section 10.2):
 * "Read-only. Archived on 10 March 2027 · Hana Aziz." In words, on a tinted band with the archive's
 * icon, with no colour to read.
 */
import { View } from 'react-native';
import { archivedBanner } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { usePathname } from 'expo-router';
import { PAGE_HREF, useInKnowledge, useInOrganisation } from '../shell/nav';
import { useSponsorChoice } from '../status/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Text, web } from '../ui';
import { ArchiveIcon } from '../ui/icons';

export function ArchivedBanner() {
  const t = useTheme();
  const { project } = useSession();
  const inOrganisation = useInOrganisation();
  const inKnowledge = useInKnowledge();
  const pathname = usePathname();
  const sponsorChoice = useSponsorChoice();
  // Only the archived project's own pages carry it: not the organisation's, not Knowledge, and not the sponsor's
  // short list across their projects, which marks the archived one "Archived" on its own row.
  const acrossProjects = pathname === PAGE_HREF.sponsorHome && sponsorChoice.chosen !== project?.id;
  if (!project?.archivedOn || inOrganisation || inKnowledge || acrossProjects) return null;
  const words = archivedBanner(t.locale, { on: project.archivedOn, by: project.archivedBy });
  return (
    <View
      role="status"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        marginBottom: space[4],
        borderRadius: radius.m,
        borderCurve: 'continuous',
        // A tinted band with no edge, so it never reads as a field to type in.
        backgroundColor: t.c.todayWash,
      }}
    >
      <Icon icon={ArchiveIcon} size={20} weight="fill" color={t.c.ink} />
      <Text variant="footnote" style={{ flex: 1 }}>
        {/* "Read-only." first, in bold, and never broken across two lines. */}
        <Text variant="footnote" weight="700" style={web({ whiteSpace: 'nowrap' })}>
          {words.readOnly}
        </Text>
        {` ${words.rest}`}
      </Text>
    </View>
  );
}
