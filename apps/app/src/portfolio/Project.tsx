import { portfolioPageWords } from '@almodeer/i18n';
import { Coming, useLook, useInFrame } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { organisationPages } from '../organisation/pages';
import { NoPage } from '../shell/NoPage';
import { managesRegisters } from '../registers/views';
import { useSession } from '../state/session';
import { usePortfolioName, usePortfolioProject } from './data';
import { PROJECTS } from './hrefs';
import { ProjectView } from './ProjectView';

/** One project in the portfolio, as its address names it. One that was archived is no longer here. */
export function Project({ id }: { id: string }) {
  const { locale, m } = useLook();
  const { orgRole } = useSession();
  const { title } = portfolioPageWords(locale);
  if (!organisationPages(orgRole).includes('projects')) return <NoPage name={title} back={{ words: m.nav.spaces.today, href: '/today' }} />;
  return <Read id={id} />;
}

function Read({ id }: { id: string }) {
  const { locale } = useLook();
  const { projects, setProject } = useSession();
  const { data, error, refetch } = usePortfolioProject(id);
  const listed = usePortfolioName(id);
  const { title } = portfolioPageWords(locale);
  const back = { words: title, href: PROJECTS };
  if (error?.data?.code === 'NOT_FOUND') return <NoPage name={title} back={back} />;
  const again = () => void refetch();
  const on = projects.find((one) => one.id === id);
  if (data) return <ProjectView data={data} onOpen={on ? () => setProject(id) : null} onEnter={on && managesRegisters(on.myRole) ? () => setProject(id, { stay: true }) : null} onAgain={again} />;
  // Its name is known from the portfolio it was opened from, or from the projects the reader is on, before the page has come and when it couldn't.
  return <Waiting title={listed ?? on?.name ?? title} {...{ back, error, again }} />;
}

function Waiting({ title, back, error, again }: { title: string; back: { words: string; href: string }; error: unknown; again: () => void }) {
  useInFrame({ name: title, back });
  return <Coming title={title} back={<BackTo {...back} />} failed={error} onRetry={again} />;
}
