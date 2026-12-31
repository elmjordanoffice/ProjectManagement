import { formatNumber, pluralise, stagesPageWords } from '@almodeer/i18n';
import { FigureLine, Tile, useLook, Words } from '../kit';
import type { Checks, Shown, StagesSeen } from './contract';
import { Path } from './Path';

/** The way from start to close, and who says where the project stands on it. `begun` counts the tasks that have started, where no other tile does. */
export function PathTile({ seen, checks, pageOf, begun = 0 }: { seen: StagesSeen; checks: Checks | null; pageOf: (stage: Shown) => string; begun?: number }) {
  const { locale } = useLook();
  const w = stagesPageWords(locale);
  return (
    <Tile size="full">
      <Path now={seen.stage} today={seen.today} checks={checks} pageOf={pageOf} />
      {begun ? <FigureLine value={formatNumber(locale, begun)} words={pluralise(locale, w.begun, begun)} /> : null}
      <Words as="small" weight="400" tone="mute" style={{ marginTop: 16 }}>
        {w.path.set}
      </Words>
    </Tile>
  );
}
