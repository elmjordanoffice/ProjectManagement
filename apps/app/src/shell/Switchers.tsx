import { useRef, useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, MenuItem, MenuSection, Popover, Press, Text, type PressRef } from '../ui';
import { CaretDownIcon } from '../ui/icons';

function Switcher({
  caption,
  value,
  options,
  selected,
  onSelect,
}: {
  caption: string;
  value: string;
  options: { id: string; label: string }[];
  selected: string | undefined;
  onSelect: (id: string) => void;
}) {
  const t = useTheme();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const many = options.length > 1;
  const body = (
    <View style={{ flex: 1 }}>
      <Text variant="caption" tone="muted">
        {caption}
      </Text>
      <Text variant="body" weight="600" numberOfLines={1} autoDirection>
        {value}
      </Text>
    </View>
  );
  if (!many) return <View style={{ paddingHorizontal: space[2], paddingVertical: space[1] }}>{body}</View>;
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        aria-label={`${caption}: ${value}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={({ hovered, pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          paddingHorizontal: space[2],
          paddingVertical: space[1],
          borderRadius: radius.s,
          backgroundColor: hovered || pressed ? t.c.fill : 'transparent',
        })}
      >
        {body}
        <Icon icon={CaretDownIcon} size={16} />
      </Press>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={caption} width={260}>
        <View role="menu" aria-label={caption}>
          <MenuSection>
            {options.map((o) => (
              <MenuItem
                key={o.id}
                label={o.label}
                checked={o.id === selected}
                onPress={() => {
                  setOpen(false);
                  onSelect(o.id);
                }}
              />
            ))}
          </MenuSection>
        </View>
      </Popover>
    </>
  );
}

export function OrgSwitcher() {
  const t = useTheme();
  const s = useSession();
  const name = (o: { name: string; kind: 'company' | 'personal' }) => (o.kind === 'personal' ? t.m.account.personal : o.name);
  return (
    <Switcher
      caption={t.m.account.organisation}
      value={name(s.org)}
      selected={s.org.id}
      options={s.me.organisations.map((o) => ({ id: o.id, label: name(o) }))}
      onSelect={s.setOrg}
    />
  );
}

export function ProjectSwitcher() {
  const t = useTheme();
  const s = useSession();
  if (!s.project) return null;
  return (
    <Switcher
      caption={t.m.account.project}
      value={s.project.name}
      selected={s.project.id}
      options={s.projects.map((p) => ({ id: p.id, label: p.name }))}
      onSelect={s.setProject}
    />
  );
}
