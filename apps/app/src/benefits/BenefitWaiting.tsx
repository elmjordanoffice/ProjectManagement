import { View } from 'react-native';
import { benefitPageWords, interpolate } from '@almodeer/i18n';
import { Brief, Loading, NotLoaded, NotShared, useInFrame, useLook, Words } from '../kit';
import { BENEFITS_HREF } from './say';

/** The page before its benefit has come, when it couldn't, and when this person isn't given it. */
export function BenefitWaiting({ failed, gone = false, onRetry }: { failed: unknown; gone?: boolean; onRetry: () => void }) {
  const { locale, m } = useLook();
  const name = interpolate(benefitPageWords(locale).page.name, { label: '' }).trim();
  const back = { words: m.registerPages.views.benefits, href: BENEFITS_HREF };
  useInFrame({ name, back });
  return (
    <Brief
      name={name}
      top={
        gone ? (
          <View style={{ gap: 6, maxWidth: 620 }}>
            <NotShared back={back} />
            <Words tone="mute">{m.benefits.page.refusedBody}</Words>
          </View>
        ) : failed ? (
          <NotLoaded error={failed} onRetry={onRetry} />
        ) : (
          <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'drawing', height: 260 }, { kind: 'rows', count: 4 }]} />
        )
      }
    />
  );
}
