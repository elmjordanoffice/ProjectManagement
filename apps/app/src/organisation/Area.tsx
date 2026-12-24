import type { ReactNode } from 'react';
import { Redirect, type Href } from 'expo-router';
import { organisationPageWords } from '@almodeer/i18n';
import { Loading, NotLoaded, Row, Rows, useInFrame, useLook, Words, Workbench } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { NoPage } from '../shell/NoPage';
import { useSession } from '../state/session';
import { ORG_PAGE_HREF, ORGANISATION_HOME, organisationPages, type OrgPage } from './pages';

export interface AreaProps {
  page: Exclude<OrgPage, 'projects'>;
  /** Its views, where it has two. */
  views?: ReactNode;
  /** Its one action. */
  end?: ReactNode;
  children: ReactNode;
}

/** A page of the organisation's own: its people, its templates or its settings. It stands outside any project. */
export function Area(props: AreaProps) {
  const { m } = useLook();
  const { orgRole } = useSession();
  if (!organisationPages(orgRole).includes(props.page)) return <NoPage name={m.projects.organisation.pages[props.page]} back={{ words: m.nav.spaces.today, href: '/today' }} />;
  return <Opened {...props} />;
}

function Opened({ page, views, end, children }: AreaProps) {
  const { m, layout } = useLook();
  const { title, pages } = m.projects.organisation;
  const back = { words: title, href: ORGANISATION_HOME };
  useInFrame({ name: pages[page], back });
  return (
    // On a phone the area's own list is the way to its pages; elsewhere they stand in the sidebar.
    <Workbench name={pages[page]} back={layout === 'phone' ? <BackTo {...back} /> : undefined} views={views} end={end} flow>
      {children}
    </Workbench>
  );
}

/** What a page of the area reads: the page once it is there, blocks while it comes, and why where it doesn't. */
export function Read<T>({ of: { data, error, refetch }, children }: { of: { data: T | undefined; error: unknown; refetch: () => unknown }; children: (data: T) => ReactNode }) {
  if (data !== undefined) return <>{children(data)}</>;
  return error ? <NotLoaded error={error} onRetry={() => void refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 5 }]} />;
}

/** The area's own address: its pages, one under the other, on a phone, and its first page where the sidebar has them. Projects has a place of its own in both bars. */
export function OrganisationHome() {
  const { m, layout } = useLook();
  const { orgRole } = useSession();
  const pages = organisationPages(orgRole);
  const { title } = m.projects.organisation;
  const own = pages.filter((page) => page !== 'projects');
  const first = pages[0];
  if (!first) return <NoPage name={title} back={{ words: m.nav.spaces.today, href: '/today' }} />;
  return layout === 'phone' && own.length ? <List pages={own} /> : <Redirect href={ORG_PAGE_HREF[first] as Href} />;
}

function List({ pages }: { pages: readonly AreaProps['page'][] }) {
  const { locale, m } = useLook();
  const { org } = useSession();
  const { title, pages: names } = m.projects.organisation;
  const { lines } = organisationPageWords(locale);
  useInFrame({ name: title });
  return (
    <Workbench name={title} flow>
      <Words tone="mute" record>
        {org.name}
      </Words>
      <Rows label={title}>
        {pages.map((page) => (
          <Row key={page} name={<>{names[page]}</>} note={lines[page]} open={{ href: ORG_PAGE_HREF[page] }} caret />
        ))}
      </Rows>
    </Workbench>
  );
}
