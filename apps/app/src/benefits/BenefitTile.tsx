import type { ReactNode } from 'react';
import type { TileSize } from '@almodeer/tokens';
import { benefitName, benefitPageWords, interpolate, isolateName, type SlipReader } from '@almodeer/i18n';
import { FigureLine, SumBar, Tile, Words } from '../kit';
import type { BenefitRow } from './contract';
import { lineOf, trackOf } from './say';
import { StandsAt } from './StandsAt';

/** One benefit: how it stands, its latest figure, and how much of the way from before to its target it has come. */
export function BenefitTile({ benefit, at, size, told = false }: { benefit: BenefitRow; at: SlipReader; size: TileSize; /** The page says over them all that how they are measured, or how often, isn’t set. */ told?: boolean }) {
  const { locale, today } = at;
  const w = benefitPageWords(locale);
  const { name, now, before, goal, share, nothing, open } = trackOf(at, benefit);
  const way = Math.min(1, Math.max(0, share ?? 0));
  const { state, measureReady, start, words } = benefit;
  // Before go-live the page's head says what its measuring waits for, so its figures stand here, or what is measured in its own words.
  const early = state === 'not_started' && start?.kind === 'go_live' && !start.undated;
  const unset = state === 'not_started' && !measureReady && !words.target;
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
    <Tile tone={state === 'realised' || state === 'met' ? 'agreed' : 'plain'} size={size} name={name} record open={{ ...open, words: interpolate(w.tiles.open, { benefit: isolateName(locale, benefitName(benefit.title)) }) }}>
      {told ? null : <StandsAt benefit={benefit} today={today} />}
      {now ? <FigureLine value={now.figure.replace(/[\u2068\u2069]/g, '')} words={now.rest} /> : null}
      {share === null ? (
        <Beside>{now || (early && (before || to)) ? <>{before}{before && to ? ' · ' : ''}{to}</> : unset ? words.measure && benefitName(words.measure) : nothing}</Beside>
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

/** What stands in place of the bar, where there is anything to say. */
function Beside({ children }: { children: ReactNode }) {
  return children ? (
    <Words as="note" tone="mute" style={{ marginTop: 10 }}>
      {children}
    </Words>
  ) : null;
}
