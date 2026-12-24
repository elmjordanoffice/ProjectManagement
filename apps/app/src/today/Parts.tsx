import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { mineDayWords } from '@almodeer/i18n';
import { FootLinks, Loading, NotLoaded, PageHead, Tile, TilePage, useLook, useTilesInFrame, type Way } from '../kit';
import { usePrivateReviews } from '../foresight/data';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { AsideTile } from './AsideParts';
import { isAside } from './aside';
import { useDayPage } from './day';

/** What a page's reads have in common, as far as waiting for them goes. */
interface Read {
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** A Today whose matters aren't here: on their way, in tiles where its own will stand, or not to be had. */
export function NoDay({ name, read }: { name: string; read: Read }) {
  useTilesInFrame({ name });
  return (
    <TilePage head={<PageHead title={name} />}>
      {read.isError ? (
        <Tile size="full">
          <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
        </Tile>
      ) : (
        (['lead', 'beside', 'half', 'half'] as const).map((size, i) => (
          <Tile key={i} size={size}>
            <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: i < 2 ? 220 : 120 }]} />
          </Tile>
        ))
      )}
    </TilePage>
  );
}

/** A moment of the sprint or a benefit's value, for whoever has one beside what leads their page. */
export function AsidePart({ matter, lead, size }: { matter: Matter; /** It is the page's dark tile. */ lead?: boolean; size?: TileSize }): ReactNode {
  return isAside(matter) ? <AsideTile matter={matter} lead={lead} size={size} /> : null;
}

/** Once their own stand-up is in, the way to change it until the day ends. */
export function useStandupWay(): Way | null {
  const { open, projectId, say } = useDayPage();
  const { data } = useQuery(useTRPC().standup.mine.queryOptions({ projectId }));
  return data?.answer ? { words: say.foot.standup, onPress: () => open('standup') } : null;
}

/** The way to what changed. It is read with the page, not once it is opened: a person's list starts on their first visit, so whoever opens it weeks later finds those weeks in it. */
export function useSinceWay(): Way {
  const { open, projectId, say, space } = useDayPage();
  useQuery(useTRPC().since.list.queryOptions({ projectId, space }));
  return { words: say.foot.since, onPress: () => open('since') };
}

/** The ways out of a Today that manages nothing: their other projects, unless they stand on the page, and the private reviews of whoever holds one. */
export function useOutWays(projects = true): (Way | null)[] {
  const { locale } = useLook();
  const { go, say, today } = useDayPage();
  const { chooseAllProjects, held } = useSession();
  const reviews = usePrivateReviews();
  const others = projects && held.offered ? held.projects.length - 1 : 0;
  return [others > 0 ? { words: mineDayWords(locale, today).others(others), onPress: chooseAllProjects } : null, reviews.data?.length ? { words: say.foot.reviews, ...go({ href: '/today/review' }) } : null];
}

/** The page's quiet ways on, for those there are. */
export function FootWays({ ways }: { ways: readonly (Way | null)[] }) {
  const there = ways.flatMap((way) => (way ? [way] : []));
  return there.length ? <FootLinks ways={there} /> : null;
}
