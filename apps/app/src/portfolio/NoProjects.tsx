import { headlines, portfolioPageWords } from '@almodeer/i18n';
import { Act, BeginTile, Go, PageHead, Tile, TileActs, TilePage, useLook, useTilesInFrame, Words } from '../kit';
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
      <BeginTile words={acts.creates ? w.empty.says : `${w.empty.says} ${w.empty.noCreate}`}>
        {acts.creates ? (
          <Go arrow href={NEW_PROJECT}>
            {w.newProject}
          </Go>
        ) : null}
      </BeginTile>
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
