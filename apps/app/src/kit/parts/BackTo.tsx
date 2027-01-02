import { interpolate } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretLeftIcon } from '../../ui/icons';
import { OFF_PAPER } from '../../ui/web';
import type { Way } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';

/** The way back, before a page's name on a wide window. A phone has it in its bar, from what the page tells the frame. */
export function BackTo({ words, ...to }: Way) {
  const { c, layout, m } = useLook();
  if (layout === 'phone') return null;
  return (
    <Target {...OFF_PAPER} to={to.href === undefined ? to : { ...to, back: true }} gives aria-label={interpolate(m.nav.back, { page: words })} style={({ hovered }) => ({ width: 44, height: 44, marginStart: -14, marginEnd: -8, marginVertical: -6, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? c.hover : undefined })}>
      <Icon icon={CaretLeftIcon} weight="bold" size={18} directional color={c.ink} />
    </Target>
  );
}
