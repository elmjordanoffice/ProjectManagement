import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import { mineDayWords } from '@almodeer/i18n';
import { Act, Acts, Brief, Heading, Loading, NotLoaded, Strip, useInFrame, useLook } from '../../kit';
import { usePrivateReviews } from '../../foresight/data';
import { useTRPC } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { AsideActs, AsideBody } from './AsideParts';
import { isAside } from '../aside';
import { useDayPage, useSays } from '../day';
import { spoken } from '../says';

/** What a page's reads have in common, as far as waiting for them goes. */
interface Read {
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** A Today whose matters aren't here: on their way, or not to be had. */
export function NoDay({ name, read }: { name: string; read: Read }) {
  useInFrame({ name });
  return <Brief name={name} home waiting top={read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 320 }, { kind: 'button' }]} />} />;
}

/** A part of the page: its heading, what it rests on, and what can be done about it. */
export function Part({ heading, drawn, end, children }: { heading: string; /** A drawing brings its own labels above it, and wants more room. */ drawn: boolean; end?: ReactNode; children: ReactNode }) {
  return (
    <View role="region" aria-label={heading}>
      <Heading end={end}>{heading}</Heading>
      <View style={{ marginTop: drawn ? 14 : 4 }}>{children}</View>
    </View>
  );
}

/** How many things need the reader, a stone each, for the masthead's end. */
export function useStrip(): ReactNode {
  const { visit } = useDayPage();
  const says = useSays();
  return visit.open.length ? <Strip matters={visit.open.map((one) => ({ id: one.key, state: one.state, says: says(one) }))} /> : null;
}

/** A moment of the sprint or a benefit's value, under its own heading, for whoever has one beside what leads their page. */
export function AsidePart({ matter, lead = false }: { matter: Matter; /** Its button is the page's action. */ lead?: boolean }) {
  const says = useSays();
  if (!isAside(matter)) return null;
  return (
    <Part heading={spoken(says(matter))} drawn={false}>
      <AsideBody matter={matter} />
      <View style={{ marginTop: 16 }}>
        <AsideActs matter={matter} lead={lead} />
      </View>
    </Part>
  );
}

/** Once their own stand-up is in, the way to change it until the day ends. */
export function StandupAgain() {
  const { open, projectId, say } = useDayPage();
  const { data } = useQuery(useTRPC().standup.mine.queryOptions({ projectId }));
  return data?.answer ? (
    <Act small onPress={() => open('standup')}>
      {say.foot.standup}
    </Act>
  ) : null;
}

/** The way to what changed. It is read with the page, not once it is opened: a person's list starts on their first visit, so whoever opens it weeks later finds those weeks in it. */
export function SinceWay() {
  const { open, projectId, say, space } = useDayPage();
  useQuery(useTRPC().since.list.queryOptions({ projectId, space }));
  return (
    <Act small onPress={() => open('since')}>
      {say.foot.since}
    </Act>
  );
}

/** The small ways out at the foot of a Today that manages nothing: what changed, their other projects, and the private reviews of whoever holds one. */
export function SmallFoot({ others: names = true, since = true, children }: { /** The page has their other projects on it already. */ others?: boolean; /** The same for what changed. */ since?: boolean; children?: ReactNode }) {
  const { c, layout, locale } = useLook();
  const { go, say, today } = useDayPage();
  const { chooseAllProjects, held } = useSession();
  const reviews = usePrivateReviews();
  const others = names && held.offered ? held.projects.length - 1 : 0;
  if (!since && !children && !others && !reviews.data?.length) return null;
  return (
    <View style={{ marginTop: layout === 'phone' ? 20 : 28, paddingTop: 12, borderTopWidth: 1, borderColor: c.hair }}>
      <Acts>
        {since ? <SinceWay /> : null}
        {children}
        {others > 0 ? (
          <Act small onPress={chooseAllProjects}>
            {mineDayWords(locale, today).others(others)}
          </Act>
        ) : null}
        {reviews.data?.length ? (
          <Act small {...go({ href: '/today/review' })}>
            {say.foot.reviews}
          </Act>
        ) : null}
      </Acts>
    </View>
  );
}
