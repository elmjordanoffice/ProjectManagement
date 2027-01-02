import type { TileSize, TileTone } from '@almodeer/tokens';
import { healthPageWords, healthWhyFigure, interpolate, type HealthAt } from '@almodeer/i18n';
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

export const IS = { late: 'late', attention: 'risk', fine: 'done', no_data: 'none' } as const satisfies Record<string, PartState>;

/**
 * A mark for each of an area's measures, the worst first, and one line for how they stand. What is fine is on the area's own page,
 * and where nothing is recorded the area's one reason has said so.
 */
const Checks = ({ area }: { area: Area }) => <CountStones none="" tells={area.checks.some(({ state }) => state !== 'no_data')} said={area.said} parts={tallyOf(area.checks).map(({ state, n }) => ({ is: IS[state], count: n }))} />;

/** What an area's one reason is about, where it has a colour: what is owed to the client, and a decision that waits. */
const toneOf = ({ lead }: Area): TileTone => (lead?.key === 'owed_to_client_at_risk' ? 'client' : lead?.key === 'decisions_late' ? 'risk' : 'plain');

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
    <Tile tone={toneOf(area)} size={size} name={area.name} open={useBehind(area)}>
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
