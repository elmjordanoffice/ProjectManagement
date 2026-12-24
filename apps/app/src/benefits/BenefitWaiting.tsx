import { benefitPageWords, interpolate } from '@almodeer/i18n';
import { Coming, useLook, useTilesInFrame } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { NoPage } from '../shell/NoPage';
import { BENEFITS_HREF } from './say';

/** The page before its benefit has come, when it couldn't, and when this person isn't given it. */
export function BenefitWaiting({ failed, gone = false, onRetry }: { failed: unknown; gone?: boolean; onRetry: () => void }) {
  const { locale, m } = useLook();
  const page = { name: interpolate(benefitPageWords(locale).page.name, { label: '' }).trim(), back: { words: m.registerPages.views.benefits, href: BENEFITS_HREF } };
  return gone ? <NoPage {...page} /> : <Waiting {...page} {...{ failed, onRetry }} />;
}

function Waiting({ name, back, failed, onRetry }: { name: string; back: { words: string; href: string }; failed: unknown; onRetry: () => void }) {
  useTilesInFrame({ name, back });
  return <Coming title={name} back={<BackTo {...back} />} failed={failed} onRetry={onRetry} />;
}
