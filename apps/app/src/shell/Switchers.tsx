import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { projectIdentity, radius, space } from '@almodeer/tokens';
import { formatNumber } from '@almodeer/i18n';
import { offersProjectSettings } from '../settings/projectDetails';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Divider, Dot, Icon, MenuItem, MenuSection, Popover, Press, Text, type PressRef } from '../ui';
import { BookOpenTextIcon, CaretDownIcon, CaretRightIcon, GearSixIcon, PlusIcon } from '../ui/icons';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { useCreateAccess } from '../newProject/data';
import { useAllProjectsShown, useInKnowledge, useInOrganisation } from './nav';
import { useShell } from './ShellContext';

/**
 * The current project's name: the line above the page on wider screens (`crumb`), and on a phone the
 * line over Today's large title (`line`), which names the organisation instead while it has no
 * project yet. It opens a menu when there is something to choose there, an action sheet on a phone:
 * another project or organisation to switch to, Project settings for the project manager and
 * co-manager (UX-59), and on a phone "New project" for those who may create one (docs/delivery-and-agile.md
 * section 4.1). Otherwise it is the name alone. For a person with a role on two or more projects, "All
 * my projects" is the Projects group's first choice; while Today shows it, the bar and the line read
 * "All my projects", with no colour dot (docs/one-today.md section 4.1).
 */
export function ContextSwitcher({ variant }: { variant: 'crumb' | 'line' }) {
  const t = useTheme();
  const s = useSession();
  const router = useRouter();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const archived = s.projects.filter((p) => !!p.archivedOn);
  const crumb = variant === 'crumb';
  const orgName = (o: { name: string; kind: 'company' | 'personal' }) => (o.kind === 'personal' ? t.m.account.personal : o.name);
  const orgs = s.me.organisations;
  const manyOrgs = orgs.length > 1;
  const manyProjects = s.projects.length > 1;

  const shell = useShell();
  const access = useCreateAccess();
  // A phone has no sidebar, so its "New project" is in the project switcher.
  const creates = !crumb && access.data?.canCreate === true;
  // A phone has no sidebar either, so Knowledge is the switcher's last row, for members of the organisation (docs/knowledge-and-archive.md section 3.4).
  const knows = !crumb && s.orgRole !== null && s.orgRole !== 'guest';
  const inOrganisation = useInOrganisation();
  const inKnowledge = useInKnowledge();
  const allShown = useAllProjectsShown();
  // Project settings are the project open's: while Today shows All my projects, no one project is named to set.
  const settings = !!s.project && offersProjectSettings(s.projectRole) && !allShown;
  // Above the page, only a project is named: with none, or in the Organisation area or Knowledge, which are outside any project, the page's own title says where you are.
  if (crumb && (!s.project || inOrganisation || inKnowledge)) return <View style={{ flex: 1 }} />;
  const title = allShown ? t.m.todayAll.allProjects : (s.project?.name ?? orgName(s.org));
  const face = (
    <>
      {s.project && !allShown ? <Dot color={projectIdentity(s.project.identity)} size={8} /> : null}
      <Text
        variant="footnote"
        weight="600"
        tone="muted"
        numberOfLines={1}
        style={{ flexShrink: 1 }}
        autoDirection
      >
        {title}
      </Text>
    </>
  );
  const row = { flexDirection: 'row', alignItems: 'center', gap: space[2], minWidth: 0 } as const;
  // On a phone the line keeps a fingertip's height, as the button it is everywhere else.
  const lineHeight = crumb ? undefined : 44;
  if (!manyOrgs && !manyProjects && !settings && !creates && !knows) return <View style={{ ...row, flex: 1, minHeight: lineHeight }}>{face}</View>;

  const menuLabel =
    manyOrgs && manyProjects
      ? t.m.shell.switcher
      : manyOrgs
        ? t.m.account.organisation
        : manyProjects
          ? t.m.shell.projects
          : settings || creates
            ? t.m.projectSettings.title
            : t.m.shell.switcher;
  return (
    <View style={{ ...row, flex: 1 }}>
      <Press
        ref={anchor}
        role="button"
        // The visible title leads the name, so a voice command that says it reaches the button (WCAG 2.5.3).
        aria-label={`${title}, ${menuLabel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        ring="inner"
        style={({ hovered, pressed }) => ({
          ...row,
          flexShrink: 1,
          minHeight: crumb && !t.touch ? 36 : 44,
          paddingHorizontal: space[2],
          // The name keeps its place at the column's edge; the hover fill reaches past it.
          marginStart: -space[2],
          borderRadius: radius.s,
          backgroundColor: hovered || pressed ? t.c.fill : 'transparent',
        })}
      >
        {face}
        <Icon icon={CaretDownIcon} size={14} color={t.c.inkMuted} />
      </Press>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={menuLabel} width={300}>
        <View role="menu" aria-label={menuLabel}>
          {manyOrgs ? (
            <MenuSection title={t.m.account.organisation}>
              {orgs.map((o) => (
                <MenuItem
                  key={o.id}
                  label={orgName(o)}
                  checked={o.id === s.org.id}
                  onPress={() => {
                    setOpen(false);
                    s.setOrg(o.id);
                  }}
                />
              ))}
            </MenuSection>
          ) : null}
          {manyProjects ? (
            <MenuSection title={t.m.shell.projects}>
              {s.held.offered ? (
                <MenuItem
                  label={t.m.todayAll.allProjects}
                  checked={allShown}
                  onPress={() => {
                    setOpen(false);
                    s.chooseAllProjects();
                  }}
                />
              ) : null}
              {s.projects
                .filter((p) => !p.archivedOn)
                .map((p) => (
                  <MenuItem
                    key={p.id}
                    label={p.name}
                    checked={!allShown && p.id === s.project?.id}
                    onPress={() => {
                      setOpen(false);
                      s.setProject(p.id);
                    }}
                  />
                ))}
            </MenuSection>
          ) : null}
          {manyProjects && archived.length > 0 ? (
            // Archived projects sit under their own group, collapsed until opened (docs/knowledge-and-archive.md section 10.4).
            <MenuSection>
              <MenuItem
                icon={showArchived ? CaretDownIcon : CaretRightIcon}
                label={`${t.m.archive.switcher.archived} (${formatNumber(t.locale, archived.length)})`}
                onPress={() => setShowArchived((v) => !v)}
              />
              {showArchived
                ? archived.map((p) => (
                    <MenuItem
                      key={p.id}
                      label={p.name}
                      checked={p.id === s.project?.id}
                      onPress={() => {
                        setOpen(false);
                        s.setProject(p.id);
                      }}
                    />
                  ))
                : null}
            </MenuSection>
          ) : null}
          {creates ? (
            <MenuSection>
              <MenuItem
                icon={PlusIcon}
                label={t.m.projects.newProject.title}
                onPress={() => {
                  setOpen(false);
                  shell.openNewProject();
                }}
              />
            </MenuSection>
          ) : null}
          {settings ? (
            <>
              {manyOrgs || manyProjects || creates ? <Divider /> : null}
              <MenuSection>
                <MenuItem
                  icon={GearSixIcon}
                  label={t.m.projectSettings.title}
                  onPress={() => {
                    setOpen(false);
                    router.push('/settings/project');
                  }}
                />
              </MenuSection>
            </>
          ) : null}
          {knows ? (
            <>
              {manyOrgs || manyProjects || creates || settings ? <Divider /> : null}
              <MenuSection>
                <MenuItem
                  icon={BookOpenTextIcon}
                  label={t.m.knowledge.nav.knowledge}
                  onPress={() => {
                    setOpen(false);
                    router.push(KNOWLEDGE_HOME);
                  }}
                />
              </MenuSection>
            </>
          ) : null}
        </View>
      </Popover>
    </View>
  );
}
