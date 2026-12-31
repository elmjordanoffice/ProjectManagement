import { interpolate } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretLeftIcon } from '../../ui/icons';
import { isWeb } from '../../ui/web';
import type { Way } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Glass } from './Glass';

const SIZE = 44;

/**
 * The way back at the head of a phone. In the apps the page's own title passes under it, and it has a round of glass like the two
 * pieces beside it; in a browser it stands on the page's veil.
 */
export function BackArrow({ words, ...to }: Way) {
  const { c, m } = useLook();
  const arrow = (
    <Target to={to} aria-label={interpolate(m.nav.back, { page: words })} style={{ width: SIZE, height: SIZE, marginStart: isWeb ? -8 : 0, alignItems: 'center', justifyContent: 'center' }}>
      <Icon icon={CaretLeftIcon} weight="bold" directional color={c.ink} />
    </Target>
  );
  if (isWeb) return arrow;
  return (
    <Glass kind="top" radius={SIZE / 2} style={{ width: SIZE, height: SIZE, marginEnd: 4 }}>
      {arrow}
    </Glass>
  );
}
