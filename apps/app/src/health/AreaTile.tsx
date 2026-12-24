import type { TileSize } from '@almodeer/tokens';
import { healthPageWords, healthTally, healthWhyFigure, interpolate, type HealthAt } from '@almodeer/i18n';
import { CountStones, Figure, FigureLine, Go, LeadFoot, LeadLine, Second, Tile, TileActs, useLook, Words, type PartState } from '../kit';
import { askOf, tallyOf, type Area } from './compose';
import type { HealthActs, HealthSeen } from './contract';
import { areaPage } from './targets';
import { titleOf, useOpens } from './words';

export interface AreaTileProps {
  at: HealthAt;
  seen: HealthSeen;
  acts: HealthActs;
  area: Area;
  size: TileSize;
}

const IS = { late: 'late', attention: 'risk', fine: 'done', no_data: 'due' } as const satisfies Record<string, PartState>;

/** How many of an area's checks are missed or over, need attention, are fine, or have nothing to judge by. */
function Checks({ area }: { area: Area }) {
  const { locale } = useLook();
  return <CountStones none="" said={area.said} parts={tallyOf(area.checks).map(({ state, n }) => ({ is: IS[state], count: n, words: healthTally(locale, state, n) }))} />;
}

const useBehind = (area: Area) => ({ href: areaPage(area.domain), words: interpolate(healthPageWords(useLook().locale).open, { area: area.name }) });

/** The area that is worst off, and the one thing that helps it most. */
export function LeadArea({ at, seen, acts, area, size }: AreaTileProps) {
  const { layout } = useLook();
  const press = useOpens(acts);
  const says = healthWhyFigure(at, area.lead);
  const title = titleOf(at, seen, area);
  const ask = askOf(at, area, seen);
  // On a phone the action stands over the drawing, or the tab bar would cover it.
  const parts = [
    <Checks key="checks" area={area} />,
    ask ? (
      <LeadFoot key="foot">
        <Go arrow {...press(ask.opens)} said={`${ask.words}: ${title}`}>
          {ask.words}
        </Go>
      </LeadFoot>
    ) : null,
  ];
  return (
    <Tile tone="lead" size={size} name={area.name} open={useBehind(area)}>
      <LeadLine {...(says ? { figure: says.figure, unit: says.unit, words: [says.words, says.note].filter(Boolean).join(' ') } : { words: title })} />
      {layout === 'phone' ? parts.reverse() : parts}
    </Tile>
  );
}

/** One area: its one reason, and how its checks stand. `asks` has the one thing that helps it at its foot. */
export function AreaTile({ at, seen, acts, area, size, asks = false }: AreaTileProps & { asks?: boolean }) {
  const press = useOpens(acts);
  const says = healthWhyFigure(at, area.lead);
  const title = titleOf(at, seen, area);
  const ask = asks ? askOf(at, area, seen) : null;
  return (
    <Tile size={size} name={area.name} open={useBehind(area)}>
      {!says ? (
        <Words as="title" weight="500" balance style={{ marginTop: 10 }}>
          {title}
        </Words>
      ) : says.unit ? (
        <>
          <Figure size="sum" value={says.figure} unit={says.unit} />
          <Words as="note" weight="600" tone="lateInk" style={{ marginTop: 6 }}>
            {says.words}
          </Words>
          <Words as="note" tone="mute">
            {says.note}
          </Words>
        </>
      ) : (
        <FigureLine value={says.figure} words={says.words} tone={says.late ? 'late' : 'ink'} note={says.note} />
      )}
      <Checks area={area} />
      {ask ? (
        <TileActs>
          <Second {...press(ask.opens)} said={`${ask.words}: ${title}`}>
            {ask.words}
          </Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}
