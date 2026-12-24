import { View } from 'react-native';
import { benefitPageWords, interpolate } from '@almodeer/i18n';
import { Coming, NotShared, PageHead, Tile, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { BENEFITS_HREF } from './say';

/** The page before its benefit has come, when it couldn't, and when this person isn't given it. */
export function BenefitWaiting({ failed, gone = false, onRetry }: { failed: unknown; gone?: boolean; onRetry: () => void }) {
  const { locale, m } = useLook();
  const name = interpolate(benefitPageWords(locale).page.name, { label: '' }).trim();
  const back = { words: m.registerPages.views.benefits, href: BENEFITS_HREF };
  useTilesInFrame({ name, back });
  if (!gone) return <Coming title={name} back={<BackTo {...back} />} failed={failed} onRetry={onRetry} />;
  return (
    <TilePage head={<PageHead back={<BackTo {...back} />} title={name} />}>
      <Tile size="full">
        <View style={{ gap: 6, maxWidth: 620 }}>
          <NotShared back={back} />
          <Words tone="mute">{m.benefits.page.refusedBody}</Words>
        </View>
      </Tile>
    </TilePage>
  );
}
