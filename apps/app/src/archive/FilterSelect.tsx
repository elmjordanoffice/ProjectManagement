/**
 * One filter of the Files view: a labelled button showing what is chosen ("Any tag" when nothing is),
 * which opens a menu of the choices. The label stays visible above it, so the filter reads as a field.
 */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { Button, MenuItem, MenuSection, Popover, Text, type PressRef } from '../ui';
import { CaretDownIcon } from '../ui/icons';

export function FilterSelect<T extends string>({
  label,
  any,
  value,
  options,
  onChange,
}: {
  label: string;
  any: string;
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (value: T | null) => void;
}) {
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value)?.label ?? any;
  const pick = (v: T | null) => {
    setOpen(false);
    onChange(v);
  };
  return (
    <View style={{ gap: 6, minWidth: 160 }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      <Button ref={anchor} label={chosen} icon={CaretDownIcon} aria-haspopup="menu" aria-label={`${label}: ${chosen}`} onPress={() => setOpen(true)} />
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={label} width={260}>
        <MenuSection>
          <MenuItem label={any} checked={value === null} onPress={() => pick(null)} />
          {options.map((o) => (
            <MenuItem key={o.value} label={o.label} checked={o.value === value} onPress={() => pick(o.value)} />
          ))}
        </MenuSection>
      </Popover>
      <View style={{ height: space[1] }} />
    </View>
  );
}
