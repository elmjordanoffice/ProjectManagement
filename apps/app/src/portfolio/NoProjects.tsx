import { headlines, portfolioPageWords } from '@almodeer/i18n';
import { Go, PageHead, Tile, TileActs, TilePage, useLook, useTilesInFrame, Words } from '../kit';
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
        <Words style={{ maxWidth: 560 }}>{acts.onNew ? w.empty.says : `${w.empty.says} ${w.empty.noCreate}`}</Words>
        {acts.onNew ? (
          <TileActs>
            <Go onPress={acts.onNew}>{w.newProject}</Go>
          </TileActs>
        ) : null}
      </Tile>
    </TilePage>
  );
}
