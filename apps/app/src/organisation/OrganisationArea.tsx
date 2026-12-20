/**
 * The Organisation area «المؤسسة» (docs/delivery-and-agile.md section 4.7; UX-42): the organisation's
 * own pages, outside any project, reached from the account menu and the command palette. It is not a
 * space: spaces belong to a project. On a phone its address is a page pushed from the account menu,
 * with its pages as an inset list; on a wider screen it opens on its first page, and its pages are a
 * row of links under the title, the current one orange.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, type Href } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { EmptyState, Group, GroupRow, PageHeader, PressLink, RowIcon, Text, type MainAction } from '../ui';
import { BuildingsIcon, GearSixIcon, NotepadIcon, StackIcon, UsersThreeIcon } from '../ui/icons';
import type { IconComponent } from '../ui/Icon';
import { ORG_PAGE_HREF, organisationPages, type OrgPage } from './pages';

const ICONS: Record<OrgPage, IconComponent> = { members: UsersThreeIcon, projects: StackIcon, templates: NotepadIcon, settings: GearSixIcon };

/** The area's pages as a row of links, on a tablet or desktop. */
function PageLinks({ pages, current }: { pages: OrgPage[]; current: OrgPage }) {
  const t = useTheme();
  const w = t.m.projects.organisation;
  if (pages.length < 2) return null;
  return (
    <View role="navigation" aria-label={w.title} style={{ marginBottom: space[6] }}>
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
        {pages.map((page) => {
          const here = page === current;
          return (
            <View key={page} role="listitem">
              <PressLink
                href={ORG_PAGE_HREF[page]}
                aria-current={here ? 'page' : undefined}
                ring={here ? 'outer' : 'inner'}
                style={({ hovered, pressed }) => ({
                  height: t.touch ? 44 : 36,
                  justifyContent: 'center',
                  paddingHorizontal: space[4],
                  borderRadius: radius.pill,
                  backgroundColor: here ? t.c.accent : hovered || pressed ? t.c.glassHover : 'transparent',
                })}
              >
                <Text variant="footnote" weight={here ? '600' : '500'} tone={here ? 'onAccent' : 'primary'}>
                  {w.pages[page]}
                </Text>
              </PressLink>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * One page of the area: its title, the row of the area's pages on a wider screen, its sentence and
 * what it holds. Someone the page is not for is told so, though nothing leads them here.
 */
export function OrganisationPage({ page, sentence, main, children }: { page: OrgPage; sentence?: string | null; main?: MainAction; children: ReactNode }) {
  const t = useTheme();
  const session = useSession();
  const w = t.m.projects.organisation;
  const pages = organisationPages(session.orgRole);
  // Projects, the portfolio, is its leaders' (portfolio leads among them), and says so to anyone else (Phase 5's screen review).
  if (!pages.includes(page)) return <EmptyState icon={BuildingsIcon} title={w.title} body={page === 'projects' ? t.m.portfolio.leadersOnly : w.adminsOnly} />;
  const phone = t.layout === 'phone';
  // With one page in the area (a portfolio lead's Projects), it is titled by its own name at every size, as on a phone;
  // with more, the area's name heads them and the row of pages names the current one.
  const own = phone || pages.length < 2;
  return (
    <View style={{ width: '100%' }}>
      <PageHeader eyebrow={phone ? undefined : session.org.name} title={own ? w.pages[page] : w.title} main={main} />
      {phone ? null : <PageLinks pages={pages} current={page} />}
      <View style={{ gap: space[5] }}>
        {sentence ? (
          <Text variant={phone ? 'body' : 'headline'} weight="400" testID="organisation-sentence">
            {sentence}
          </Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** The area's own address: its pages as an inset list on a phone, its first page on a wider screen. */
export function OrganisationHome() {
  const t = useTheme();
  const session = useSession();
  const w = t.m.projects.organisation;
  const pages = organisationPages(session.orgRole);
  if (pages.length === 0) return <EmptyState icon={BuildingsIcon} title={w.title} body={w.adminsOnly} />;
  if (t.layout !== 'phone') return <Redirect href={ORG_PAGE_HREF[pages[0]!] as Href} />;
  return (
    <View style={{ gap: space[5] }}>
      <PageHeader title={w.title} />
      <Group label={w.title}>
        {pages.map((page) => (
          <GroupRow key={page} title={w.pages[page]} subtitle={w.pageLines[page]} leading={<RowIcon icon={ICONS[page]} />} href={ORG_PAGE_HREF[page]} />
        ))}
      </Group>
    </View>
  );
}
