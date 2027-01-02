import { commitmentsSummary, formatNumber, interpolate, isolateName, joinList, pluralise, portfolioPageWords, type Locale } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { CountList, CountStones, FigureLine, Tile, useLook, Words, type Way } from '../kit';
import { stonesOf, type Late, type openThings, type Row } from './compose';
import { projectHref } from './hrefs';

/** Of the commitments that are past their dates, how many only wait for earlier work; null where that isn't known, or none is late. */
export function onlyWaits(locale: Locale, { late, waiting }: Late): string | null {
  if (!late || waiting === null) return null;
  const { waits } = portfolioPageWords(locale).open.late;
  return waiting === 0 ? pluralise(locale, waits.none, late) : waiting === late ? pluralise(locale, waits.all, late) : pluralise(locale, waits.some, waiting);
}

interface LateTileProps {
  of: Late;
  size: TileSize;
  name?: string;
  /** Said of one project, whose open commitments are counted with it. */
  one?: boolean;
  /** That project is finished: with none of its commitments open, nothing in it can be late any more. */
  over?: boolean;
  open?: Way;
}

/** What is past its date, and how much of it only waits for earlier work. */
export function LateTile({ of, size, name, one = false, over = false, open }: LateTileProps) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).open.late;
  if (over && of.open === 0 && of.done) {
    return (
      <Tile size={size} name={w.over.name} open={open}>
        <Says>{pluralise(locale, w.over.done, of.done)}</Says>
        <CountStones none="" said={pluralise(locale, w.key.done, of.done)} parts={[{ is: 'done', count: of.done }]} />
      </Tile>
    );
  }
  const none = of.open + of.done === 0 ? w.nothing : of.open === 0 ? w.noneOpen : w.none;
  return (
    <Tile size={size} name={name ?? w.name} open={open}>
      {of.late ? (
        <FigureLine value={formatNumber(locale, of.late)} words={one ? pluralise(locale, w.of, of.late, { open: formatNumber(locale, of.open) }) : pluralise(locale, w.words, of.late)} tone="late" note={onlyWaits(locale, of) ?? undefined} />
      ) : (
        <Says>{none}</Says>
      )}
      {of.open + of.done ? (
        <CountStones
          none=""
          said={commitmentsSummary(locale, { done: of.done, onTime: of.onTime, atRisk: of.risk, late: of.late })}
          parts={stonesOf(of).map((part) => ({ ...part, ...(part.count ? { words: pluralise(locale, w.key[part.is], part.count) } : {}) }))}
        />
      ) : null}
      {of.unlinked ? (
        <Words as="small" weight="400" tone="mute" style={{ marginTop: 6 }}>
          {pluralise(locale, w.unlinked, of.unlinked)}
        </Words>
      ) : null}
    </Tile>
  );
}

/** A tile's own line where it has no number to show. */
export function Says({ children }: { children: string }) {
  return (
    <Words as="title" weight="500" balance style={{ marginTop: 10 }}>
      {children}
    </Words>
  );
}

type Things = ReturnType<typeof openThings>;
/** This many projects stand in a tile; the rest are in the table behind it. */
const SHOWN = 3;

/** In which projects: their names under the number while they are few, a row each with its own number where there are several. */
function In({ rows, count }: { rows: readonly Row[]; count: (row: Row) => number }) {
  if (rows.length < 2) return null;
  return <CountList none="" rows={rows.slice(0, SHOWN).map((row) => ({ id: row.id, count: count(row), words: row.name, open: { href: projectHref(row.id) } }))} />;
}

const inOne = (locale: Locale, rows: readonly Row[]): string | undefined => (rows.length === 1 ? interpolate(portfolioPageWords(locale).open.risks.in, { projects: joinList(locale, rows.map(({ name }) => isolateName(locale, name))) }) : undefined);

/** The decisions that are open. One past its day gives the tile its colour. */
export function DecisionsTile({ of, size, open }: { of: Things['decisions']; size: TileSize; open?: Way }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).open.decisions;
  return (
    <Tile size={size} tone={of.past ? 'risk' : 'plain'} name={w.name} under={inOne(locale, of.in)} open={open}>
      {of.open ? (
        <>
          <FigureLine value={formatNumber(locale, of.open)} words={pluralise(locale, w.words, of.open)} note={of.past ? pluralise(locale, w.past, of.past) : pluralise(locale, w.fine, of.open)} />
          <In rows={of.in} count={(row) => row.counts!.decisionsOpen} />
        </>
      ) : (
        <Says>{w.none}</Says>
      )}
    </Tile>
  );
}

/** The confirmed risks that need attention. */
export function RisksTile({ of, size, open }: { of: Things['risks']; size: TileSize; open?: Way }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).open.risks;
  return (
    <Tile size={size} name={w.name} under={inOne(locale, of.in)} open={open}>
      {of.attention ? (
        <>
          <FigureLine value={formatNumber(locale, of.attention)} words={pluralise(locale, w.words, of.attention)} tone="risk" />
          <In rows={of.in} count={(row) => row.counts!.risksNeedAttention!} />
        </>
      ) : (
        <Says>{of.known ? w.none : w.noRegister}</Says>
      )}
    </Tile>
  );
}
