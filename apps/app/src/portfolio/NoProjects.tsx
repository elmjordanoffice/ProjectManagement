import { headlines, portfolioPageWords } from '@almodeer/i18n';
import { Go, PageHead, Tile, TileActs, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import { NEW_PROJECT } from '../shell/navOrder';
import type { PortfolioActs } from './PortfolioView';
import { Which } from './Which';

/** Before the organisation has a project. */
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
    </TilePage>
  );
}
