import type { TileSize } from '@almodeer/tokens';
import { benefitName, benefitPageWords, interpolate, isolateName, type SlipReader } from '@almodeer/i18n';
import { FigureLine, SumBar, Tile, Words } from '../kit';
import type { BenefitRow } from './contract';
import { lineOf, trackOf } from './say';
import { StandsAt } from './StandsAt';

/** One benefit: how it stands, its latest figure, and how much of the way from before to its target it has come. */
export function BenefitTile({ benefit, at, size }: { benefit: BenefitRow; at: SlipReader; size: TileSize }) {
  const { locale, today } = at;
  const w = benefitPageWords(locale);
  const { name, now, before, goal, share, nothing, open } = trackOf(at, benefit);
  const way = Math.min(1, Math.max(0, share ?? 0));
  const to = goal ? (
    <>
      {`${w.figure.target} `}
      <Words tone="ink" weight="600" piece>
        {goal.figure}
      </Words>
      {goal.when ? ' ' : ''}
      {goal.when ? (
        <Words weight={goal.late ? '600' : '400'} tone={goal.late ? 'lateInk' : 'mute'}>
          {goal.when}
        </Words>
      ) : null}
    </>
  ) : null;
  return (
    <Tile tone={benefit.state === 'realised' || benefit.state === 'met' ? 'agreed' : 'plain'} size={size} name={name} record open={{ ...open, words: interpolate(w.tiles.open, { benefit: isolateName(locale, benefitName(benefit.title)) }) }}>
      <StandsAt benefit={benefit} today={today} />
      {now ? <FigureLine value={now.figure.replace(/[\u2068\u2069]/g, '')} words={now.rest} /> : null}
      {share === null ? (
        <Words as="note" tone="mute" style={{ marginTop: 10 }}>
          {now ? <>{[before].filter(Boolean)}{before && to ? ' · ' : ''}{to}</> : nothing}
        </Words>
      ) : (
        <SumBar
          said={lineOf(at, benefit)}
          parts={[
            { id: 'come', share: way, is: 'done' },
            { id: 'rest', share: 1 - way, is: 'unused' },
          ]}
          start={before}
          end={to}
        />
      )}
    </Tile>
  );
}
