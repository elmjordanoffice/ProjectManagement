import { partsWords } from '@almodeer/i18n';
import { Brief, NotShared, useInFrame, useLook } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { useGlobalSearchParams, usePathname } from '../lib/here';
import { recordIn } from '../state/address';
import { useSession } from '../state/session';

/**
 * What stands in the place of a page this person can't open, and of a page about something that isn't there. The words are
 * the same everywhere, so they never say which of the two it is; `why` is for a page that every project has, where there is
 * nothing to give away by saying whom it is for.
 */
export function NoPage({ name, back, why }: { /** The page's own name, as its links give it. */ name: string; back: { words: string; href: string }; why?: string | undefined }) {
  useInFrame({ name, back });
  return <Brief name={name} back={<BackTo {...back} />} waiting top={<NotShared back={back} {...(why ? { words: why } : null)} />} />;
}

/** A page of the project that is the managers' alone, for anybody else who comes to its address. Of one record it says no more than of one that isn't there. */
export function ManagersPage({ name, back }: { name: string; back: { words: string; href: string } }) {
  const { locale } = useLook();
  const record = recordIn(usePathname(), useGlobalSearchParams());
  return <NoPage name={name} back={back} why={record ? undefined : partsWords(locale).managersOnly} />;
}

/** A register or a log that holds nothing this person may read yet: a member of the team reads what names them, the sponsor what is confirmed. */
export function NothingYours({ name, back }: { name: string; back: { words: string; href: string } }) {
  const { locale } = useLook();
  const { projectRole } = useSession();
  return <NoPage name={name} back={back} why={projectRole === 'team' || projectRole === 'sponsor' ? partsWords(locale).nothingYours : undefined} />;
}
