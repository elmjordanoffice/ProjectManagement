import { headlines, portfolioPageWords } from '@almodeer/i18n';
import { Act, Go, PageHead, Tile, TileActs, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import { ORG_PAGE_HREF } from '../organisation/pages';
import { NEW_PROJECT } from '../shell/navOrder';
import type { PortfolioActs } from './PortfolioView';
import { Which } from './Which';

/** Before the organisation has a project: how the first one starts and, on a new copy, whose company it is. */
export function NoProjects({ acts }: { acts: PortfolioActs }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale);
  useTilesInFrame({ name: w.title });
  return (
    <TilePage
      head={
        <>
          <PageHead title={headlines.portfolio.none({ locale, today: '' }).lines.join(' ')} />
          <Which view="current" acts={acts} />
        </>
      }
    >
      <Tile size="full">
        <Words style={{ maxWidth: 560 }}>{acts.creates ? w.empty.says : `${w.empty.says} ${w.empty.noCreate}`}</Words>
        {acts.creates ? (
          <TileActs>
            <Go href={NEW_PROJECT}>{w.newProject}</Go>
          </TileActs>
        ) : null}
      </Tile>
      {acts.unnamed ? (
        <Tile size="full" name={w.unnamed.name}>
          <Words style={{ maxWidth: 560 }}>{w.unnamed.says}</Words>
          <TileActs>
            <Act href={ORG_PAGE_HREF.settings}>{w.unnamed.give}</Act>
          </TileActs>
        </Tile>
      ) : null}
    </TilePage>
  );
}
