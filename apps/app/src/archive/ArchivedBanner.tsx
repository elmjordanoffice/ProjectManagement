/**
 * The line every space of an archived project carries (docs/knowledge-and-archive.md section 10.2):
 * "Read-only. Archived on 10 March 2027 · Hana Aziz.", and on the pages of its benefits "Archived. Values can still be recorded." In words, with the archive's icon and no colour
 * to read. It stands still over the page, on the quiet ground from the window's edge.
 */
import { View } from 'react-native';
import { archivedBanner } from '@almodeer/i18n';
import { useGlobalSearchParams, usePathname } from '../lib/here';
import { useLook, Words } from '../kit';
import { PAGE_HREF, useInKnowledge, useInOrganisation } from '../shell/nav';
import { useSponsorChoice } from '../status/data';
import { useSession } from '../state/session';
import { Icon } from '../ui/Icon';
import { ArchiveIcon } from '../ui/icons';

/** What an archived project's own pages say of it, or null on any other page. */
export function useArchivedLine(): { readOnly: string; rest: string } | null {
  const { locale } = useLook();
  const { project } = useSession();
  const inOrganisation = useInOrganisation();
  const inKnowledge = useInKnowledge();
  const pathname = usePathname();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const sponsorChoice = useSponsorChoice();
  // Only the archived project's own pages carry it: not the organisation's, not Knowledge, and not the sponsor's
  // short list across their projects, which marks the archived one "Archived" on its own row.
  const acrossProjects = pathname === PAGE_HREF.sponsorHome && sponsorChoice.chosen !== project?.id;
  if (!project?.archivedOn || inOrganisation || inKnowledge || acrossProjects) return null;
  const inBenefits = pathname.startsWith(`${PAGE_HREF.scope}/benefits/`) || (pathname === PAGE_HREF.scope && view === 'benefits');
  return archivedBanner(locale, { on: project.archivedOn, by: project.archivedBy }, inBenefits);
}

export function ArchivedBanner() {
  const { c, layout } = useLook();
  const words = useArchivedLine();
  if (!words) return null;
  return (
    <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
      {/* On a phone the line has room for its words alone. */}
      {layout === 'phone' ? null : <Icon icon={ArchiveIcon} size={18} weight="fill" color={c.ink} />}
      <View style={{ flexShrink: 1 }}>
        <Words as="note" tone="mute">
          <Words weight="600" tone="ink">
            {words.readOnly}
          </Words>
          {` ${words.rest}`}
        </Words>
      </View>
    </View>
  );
}
