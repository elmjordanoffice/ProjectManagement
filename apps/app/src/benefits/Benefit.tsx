import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { madeWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { useRegisterReach } from '../registers/data';
import { managesRegisters, viewsOffered } from '../registers/views';
import { BenefitView } from './BenefitView';
import { BenefitWaiting } from './BenefitWaiting';
import { BENEFITS_HREF } from './say';
import { notTheirs, useBenefitActs, useBenefitSeen } from './usePages';

/** One benefit, as it is opened; `?change=1` opens its words to be completed, and `?measure=1` how it is measured. */
export default function Benefit() {
  const { id, change, measure } = useLocalSearchParams<{ id: string; change?: string; measure?: string }>();
  const router = useRouter();
  const atPress = useGoOn();
  const { locale } = useLook();
  const { project, projectRole } = useSession();
  const { seen, failed, retry } = useBenefitSeen(id, managesRegisters(projectRole));
  const acts = useBenefitActs();
  const reach = useRegisterReach();
  /** Once it is set aside there is no page of it any more. */
  const setAside: typeof acts.setAside = async (entry, why) => {
    const goOn = atPress();
    await acts.setAside(entry, why);
    goOn(() => router.replace(BENEFITS_HREF as Href), madeWords(locale).aside);
  };
  if (!seen) return <BenefitWaiting failed={failed} gone={notTheirs(failed)} lists={viewsOffered('scope', projectRole, reach.data?.views ?? null).includes('benefits')} onRetry={retry} />;
  const opens = seen.manages && seen.archivedOn === null ? (change ? 'change' : measure ? 'measure' : null) : null;
  return <BenefitView key={`${project?.id} ${id}`} seen={seen} acts={{ ...acts, setAside }} opens={opens && { is: opens }} />;
}
