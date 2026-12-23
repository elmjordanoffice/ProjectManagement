import { useId, useRef, useState } from 'react';
import { View } from 'react-native';
import { CHROME_MAX_FONT_SCALE, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Description, Icon, MenuItem, MenuSection, Popover, Press, Spinner, Text, domProps, type BarAction, type PressRef } from '../ui';
import { CaretDownIcon } from '../ui/icons';
import { Glass } from '../kit';

/** How much of a page's head its buttons take. */
export const ACTIONS = 52;

/** The buttons a page hands to the frame on a phone, on a piece of glass under the bar, so that they stay while the page scrolls. */
export function PageActions({ actions, top }: { actions: BarAction[]; /** Where the bar ends. */ top: number }) {
  if (!actions.length) return null;
  return (
    <Glass kind="top" radius={22} style={{ position: 'absolute', zIndex: 14, top, end: 12, maxWidth: '100%' }} inner={{ flexDirection: 'row', paddingHorizontal: space[1] }}>
      {actions.map((action) => (
        <PageAction key={action.key} action={action} />
      ))}
    </Glass>
  );
}

/** Its icon alone, or its name; with a menu, the choices it opens. */
function PageAction({ action }: { action: BarAction }) {
  const t = useTheme();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const describedBy = useId();
  const { menu, busy = false } = action;
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        // An icon alone needs a name; a text button is named by its text.
        aria-label={action.icon ? action.label : undefined}
        // While what it started is still running, a second press would start it again.
        aria-busy={busy || undefined}
        disabled={busy}
        aria-haspopup={menu ? 'menu' : undefined}
        aria-expanded={menu ? open : undefined}
        {...domProps({ 'aria-describedby': menu ? describedBy : undefined })}
        onPress={() => (menu ? setOpen(true) : action.onPress?.())}
        ring="inner"
        style={({ pressed }) => ({
          minWidth: 44,
          height: 44,
          paddingHorizontal: action.icon ? 0 : space[2],
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[1],
          borderRadius: radius.pill,
          opacity: pressed ? 0.5 : 1,
        })}
      >
        <View style={{ opacity: busy ? 0 : 1 }}>
          {action.icon ? (
            <Icon icon={action.icon} size={22} color={t.c.ink} />
          ) : (
            <Text variant="body" weight="600" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} numberOfLines={1}>
              {action.label}
            </Text>
          )}
        </View>
        {busy ? (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Spinner color={t.c.ink} />
          </View>
        ) : null}
        {menu ? <Icon icon={CaretDownIcon} size={12} weight="bold" color={t.c.ink} /> : null}
        {menu ? <Description id={describedBy}>{t.m.nav.views}</Description> : null}
      </Press>
      {menu ? (
        <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={t.m.nav.views}>
          <View role="menu" aria-label={t.m.nav.views}>
            <MenuSection>
              {menu.map((choice) => (
                <MenuItem
                  key={choice.key}
                  label={choice.label}
                  checked={!!choice.checked}
                  onPress={() => {
                    setOpen(false);
                    choice.onPress();
                  }}
                />
              ))}
            </MenuSection>
          </View>
        </Popover>
      ) : null}
    </>
  );
}
