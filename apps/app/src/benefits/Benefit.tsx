import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { madeWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { errorCode } from '../lib/trpc';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { managesRegisters } from '../registers/views';
import { BenefitView } from './BenefitView';
import { BenefitWaiting } from './BenefitWaiting';
import { BENEFITS_HREF } from './say';
import { useBenefitActs, useBenefitSeen } from './usePages';

/** What the server says of a benefit that isn't there, or isn't this person's to read. */
const GONE = ['NOT_FOUND', 'notFound'];

/** One benefit, as it is opened; `?change=1` opens its words to be completed. */
export default function Benefit() {
  const { id, change } = useLocalSearchParams<{ id: string; change?: string }>();
  const router = useRouter();
  const atPress = useGoOn();
  const { locale } = useLook();
  const { project, projectRole } = useSession();
  const { seen, failed, retry } = useBenefitSeen(id, managesRegisters(projectRole));
  const acts = useBenefitActs();
  /** Once it is set aside there is no page of it any more. */
  const setAside: typeof acts.setAside = async (entry, why) => {
    const goOn = atPress();
    await acts.setAside(entry, why);
    goOn(() => router.replace(BENEFITS_HREF as Href), madeWords(locale).aside);
  };
  if (!seen) return <BenefitWaiting failed={failed} gone={GONE.includes(errorCode(failed) ?? '')} onRetry={retry} />;
  return <BenefitView key={`${project?.id} ${id}`} seen={seen} acts={{ ...acts, setAside }} opens={change && seen.manages && seen.archivedOn === null ? { is: 'change' } : null} />;
}
