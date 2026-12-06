import { useRef, useState } from 'react';
import { View } from 'react-native';
import { identityFor, radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Dot, Icon, MenuItem, MenuSection, Popover, Press, Text, type PressRef } from '../ui';
import { CaretDownIcon } from '../ui/icons';

/**
 * The phone top bar's title: the current project, or the organisation when it has no project yet.
 * Someone with more than one project or organisation opens a menu from it to switch, as the
 * sidebar lets them on wider screens.
 */
export function ContextSwitcher() {
  const t = useTheme();
  const s = useSession();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const orgName = (o: { name: string; kind: 'company' | 'personal' }) => (o.kind === 'personal' ? t.m.account.personal : o.name);
  const orgs = s.me.organisations;
  const manyOrgs = orgs.length > 1;
  const manyProjects = s.projects.length > 1;
  const title = s.project?.name ?? orgName(s.org);
  const face = (
    <>
      {s.project ? <Dot color={identityFor(s.project.id)} /> : null}
      <Text variant="headline" numberOfLines={1} style={{ flexShrink: 1 }} autoDirection>
        {title}
      </Text>
    </>
  );
  const row = { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[2], minWidth: 0 } as const;
  if (!manyOrgs && !manyProjects) return <View style={row}>{face}</View>;

  const menuLabel = manyOrgs && manyProjects ? t.m.shell.switcher : manyOrgs ? t.m.account.organisation : t.m.shell.projects;
  return (
    <>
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
          minHeight: 44,
          paddingHorizontal: space[1],
          borderRadius: radius.s,
          backgroundColor: hovered || pressed ? t.c.fill : 'transparent',
        })}
      >
        {face}
        <Icon icon={CaretDownIcon} size={16} color={t.c.inkMuted} />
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
        </View>
      </Popover>
    </>
  );
}
