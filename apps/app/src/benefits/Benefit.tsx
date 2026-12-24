import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { errorCode } from '../lib/trpc';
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
  const { project, projectRole } = useSession();
  const { seen, failed, retry } = useBenefitSeen(id, managesRegisters(projectRole));
  const acts = useBenefitActs();
  if (!seen) return <BenefitWaiting failed={failed} gone={GONE.includes(errorCode(failed) ?? '')} onRetry={retry} />;
  return <BenefitView key={`${project?.id} ${id}`} seen={seen} acts={acts} opens={change && seen.manages && seen.archivedOn === null ? { is: 'change' } : null} onLeave={() => router.replace(BENEFITS_HREF as Href)} />;
}
