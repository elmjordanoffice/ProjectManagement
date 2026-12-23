import { useRef, useState } from 'react';
import { IconButton } from './Button';
import type { IconComponent } from './Icon';
import { DotsThreeIcon } from './icons';
import { MenuItem, MenuSection } from './Menu';
import { Popover } from './Popover';
import type { PressRef } from './Press';

export interface MoreAction {
  key: string;
  label: string;
  icon?: IconComponent;
  /** Drawn in red; the action it starts asks to be confirmed before anything is done. */
  destructive?: boolean;
  onPress: () => void;
}

/**
 * A "⋯" button and its menu, for a page's or a row's rare and destructive actions, which are drawn in
 * red and confirmed before they are done (docs/design-system.md section 8.2). `label` names what the
 * menu is for, such as "More for this report".
 */
export function MoreActions({ label, actions }: { label: string; actions: readonly MoreAction[] }) {
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton ref={anchor} icon={DotsThreeIcon} label={label} aria-haspopup="menu" onPress={() => setOpen(true)} />
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={label} width={260}>
        <MenuSection>
          {actions.map((a) => (
            <MenuItem
              key={a.key}
              label={a.label}
              icon={a.icon}
              destructive={a.destructive}
              onPress={() => {
                setOpen(false);
                a.onPress();
              }}
            />
          ))}
        </MenuSection>
      </Popover>
    </>
  );
}
