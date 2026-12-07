import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { identityFor, radius, space } from '@almodeer/tokens';
import { offersProjectSettings } from '../settings/projectDetails';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Divider, Dot, Icon, MenuItem, MenuSection, Popover, Press, Text, type PressRef } from '../ui';
import { CaretDownIcon, GearSixIcon } from '../ui/icons';

/**
 * The current project's name, or the organisation's when it has no project yet: the phone top bar's
 * title (`title`) and the line above the page on wider screens (`crumb`). It opens a menu when there
 * is something to choose there: another project or organisation to switch to, and Project settings
 * for the project manager and co-manager (UX-59). Otherwise it is the name alone.
 */
export function ContextSwitcher({ variant = 'title' }: { variant?: 'title' | 'crumb' }) {
  const t = useTheme();
  const s = useSession();
  const router = useRouter();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const crumb = variant === 'crumb';
  const orgName = (o: { name: string; kind: 'company' | 'personal' }) => (o.kind === 'personal' ? t.m.account.personal : o.name);
  const orgs = s.me.organisations;
  const manyOrgs = orgs.length > 1;
  const manyProjects = s.projects.length > 1;
  const settings = !!s.project && offersProjectSettings(s.projectRole);
  // Above the page, only a project is named: with none, the page's own title says where you are.
  if (crumb && !s.project) return <View style={{ flex: 1 }} />;
  const title = s.project?.name ?? orgName(s.org);
  const face = (
    <>
      {s.project ? <Dot color={identityFor(s.project.id)} size={crumb ? 8 : undefined} /> : null}
      <Text
        variant={crumb ? 'footnote' : 'headline'}
        weight={crumb ? '600' : undefined}
        tone={crumb ? 'muted' : undefined}
        numberOfLines={1}
        style={{ flexShrink: 1 }}
        autoDirection
      >
        {title}
      </Text>
    </>
  );
  const row = { flexDirection: 'row', alignItems: 'center', gap: space[2], minWidth: 0 } as const;
  if (!manyOrgs && !manyProjects && !settings) return <View style={{ ...row, flex: 1 }}>{face}</View>;

  const menuLabel =
    manyOrgs && manyProjects ? t.m.shell.switcher : manyOrgs ? t.m.account.organisation : manyProjects ? t.m.shell.projects : t.m.projectSettings.title;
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
          paddingHorizontal: crumb ? space[2] : space[1],
          // Above the page the name keeps its place at the column's edge; the hover fill reaches past it.
          marginStart: crumb ? -space[2] : 0,
          borderRadius: radius.s,
          backgroundColor: hovered || pressed ? t.c.fill : 'transparent',
        })}
      >
        {face}
        <Icon icon={CaretDownIcon} size={crumb ? 14 : 16} color={t.c.inkMuted} />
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
              {s.projects.map((p) => (
                <MenuItem
                  key={p.id}
                  label={p.name}
                  checked={p.id === s.project?.id}
                  onPress={() => {
                    setOpen(false);
                    s.setProject(p.id);
                  }}
                />
              ))}
            </MenuSection>
          ) : null}
          {settings ? (
            <>
              {manyOrgs || manyProjects ? <Divider /> : null}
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
        </View>
      </Popover>
    </View>
  );
}
