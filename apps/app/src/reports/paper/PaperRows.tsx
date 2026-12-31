/**
 * The rows of a report's paper: a day at the start, the name of what it is the day of, and at the end what the part is asked for.
 * All of a paper's days stand in one column. Its dates have a line down their side as well, dark as far as the paper's own day.
 */
import { createContext, useContext } from 'react';
import { View } from 'react-native';
import type { PaperDates, PaperRow, PaperRows as Rows, PaperWords, ReportPaper } from '@almodeer/domain';
import { interpolate, reportPaperWords } from '@almodeer/i18n';
import { Diamond } from '../../drawings/marks';
import { useLettersCame } from '../../kit/lettersCame';
import { useLook } from '../../kit/look';
import { useSheet } from '../../kit/Paper';
import { Dotted } from '../../kit/sheet/Dotted';
import { HEARD, Words, type WordsProps } from '../../kit/Words';
import { wideIn } from '../../kit/wide';
import { isWeb } from '../../ui/web';
import { HeldBack, type Held } from './HeldBack';

/** The figures that open where they came from, for whoever may go there. */
export interface Opens {
  can: (figure: string) => boolean;
  open: (figure: string) => void;
}

/** How the sheet's width is shared: the column of days, and where everything else starts, which on a narrow sheet is its edge. */
interface Columns {
  days: number;
  gap: number;
  /** Beside the days: titles, sentences and names all start there. */
  at: number;
  /** Too narrow for two columns, a row has its day over its name. */
  over: boolean;
}

const ColumnsContext = createContext<Columns>({ days: 0, gap: 0, at: 0, over: false });
export const PaperColumns = ColumnsContext.Provider;
export const useColumns = () => useContext(ColumnsContext);

/** One column for every day on the paper, as wide as the widest of them, within what its names can spare. */
export function usePaperColumns({ parts }: Pick<ReportPaper, 'parts'>): Columns {
  const { scale, letters } = useLook();
  const { words } = useSheet();
  const came = useLettersCame();
  const face = letters('body', { weight: '600' });
  if (words < 300 * scale) return { days: 0, gap: 0, at: 0, over: true };
  const wide = words >= 500 * scale;
  const [least, most, gap] = wide ? [92, 124, 20] : [68, 112, 12];
  const all = parts.flatMap((p) => (p.kind === 'dates' ? [...p.rows.map((r) => r.day.text), p.now.day] : p.kind === 'rows' ? p.rows.map((r) => r.day.text) : []));
  // Its digits are all as wide as a zero, so that they stand under each other.
  const widest = Math.max(0, ...all.map((text) => wideIn(text.replace(/\d/g, '0'), face, came)));
  const days = Math.ceil(Math.min(most * scale, Math.max(least * scale, widest + 1)));
  return { days, gap, at: wide ? days + gap : 0, over: false };
}

/** Words of the paper, their figures dotted where they open. */
export function Said({ of, opens, ...look }: { of: PaperWords; opens: Opens | undefined } & Omit<WordsProps, 'children'>) {
  const { locale } = useLook();
  const marks = opens ? (of.marks ?? []).filter((m) => opens.can(m.id)) : [];
  return <Dotted record={undefined} text={of.text} marks={marks} onOpen={opens?.open} opens={(words) => interpolate(reportPaperWords(locale).sheet.opens, { words })} {...look} />;
}

/** What became of something is a few words beside its name, which stay on one line. */
const inOne = ({ text, ...rest }: PaperWords): PaperWords => ({ text: text.length <= 28 ? text.replaceAll(' ', '\u00a0') : text, ...rest });

/** A day stays on one line while its column holds it, and one of two days, or "by", goes over it where it doesn't. */
const overDay = ({ text, ...rest }: PaperWords): PaperWords => ({ text: text.replace(/\u00a0(?=\d+\u00a0\S+$)/, ' '), ...rest });

/** Above and below the words of a row. */
const AIR = 10;
const MARK = 16;
/** How far the names of the dates stand in from their line. */
const LINE = 28;

export function PaperRows({ of, opens, held }: { of: Rows | PaperDates; opens: Opens | undefined; held: Held | null }) {
  const { cols, rows, more } = of;
  const { locale } = useLook();
  const { days, gap, over } = useColumns();
  const [now, fold] = of.kind === 'dates' ? [of.now, of.fold] : [null, null];
  const ends = rows.some((r) => r.end);
  // Without a column of its own the day that the plan gives is called what it is in the first row, and in a word after that.
  const first = rows.findIndex((r) => r.end);
  const endIs = (i: number) => (cols.quiet || cols.endSays ? null : now && i > first ? reportPaperWords(locale).sheet.earliest : cols.end);
  const lines = rows.flatMap((row, i) => [
    ...(fold?.before === i ? [<Folded key="fold" of={fold.words} ahead={!!now && i >= now.before} />] : []),
    ...(now?.before === i ? [<Now key="now" of={now} first={i === 0} />] : []),
    <OneRow
      key={`${row.id ?? row.name} ${i}`}
      of={row}
      endIs={endIs(i)}
      opens={opens}
      ends={ends}
      held={!!held && !held.whole && held.entries.some((e) => e.id === row.id)}
      side={now && { ahead: i >= now.before, first: i === 0, last: i === rows.length - 1 }}
      next={i === now?.before}
      later={!!now && i > now.before}
    />,
  ]);
  return (
    <View>
      <View role="table" aria-label={of.heading}>
        {isWeb ? (
          <View role="row" style={HEARD}>
            {[cols.day, cols.name, ...(ends ? [cols.end] : [])].map((head, i) => (
              <View key={i} role="columnheader">
                <Words as="small">{head}</Words>
              </View>
            ))}
          </View>
        ) : null}
        {lines}
        {now && now.before >= rows.length ? <Now of={now} last /> : null}
      </View>
      {more ? (
        <Words as="note" tone="mute" style={{ marginTop: 6, marginStart: over ? 0 : days + gap }}>
          {more}
        </Words>
      ) : null}
    </View>
  );
}

/** A stretch of the line down the dates: dark for what was lived, light for what is ahead. */
function Side({ ahead, from = 0, to }: { ahead: boolean; from?: number; to?: number }) {
  const { c } = useLook();
  const { days, gap } = useColumns();
  return <View aria-hidden style={{ position: 'absolute', start: days + gap + MARK / 2 - 0.75, width: 1.5, top: from, ...(to === undefined ? { bottom: 0 } : { height: to - from }), backgroundColor: ahead ? c.planned : c.ink }} />;
}

/** How many dates gave way, on a page that must be one. */
function Folded({ of, ahead }: { of: string; ahead: boolean }) {
  const { c } = useLook();
  const { days, gap } = useColumns();
  return (
    <View role="row" style={{ paddingVertical: AIR, borderTopWidth: 1, borderColor: c.hair, paddingStart: days + gap + LINE }}>
      <Side ahead={ahead} />
      <View role="cell">
        <Words tone="mute">{of}</Words>
      </View>
    </View>
  );
}

interface OneRowProps {
  of: PaperRow;
  /** What stands at its end, in the words of the paper, for a sheet too narrow to have that over a column. */
  endIs: string | null;
  opens: Opens | undefined;
  /** Some row of the part has something at its end. */
  ends: boolean;
  /** It is in the report only once a manager says so. */
  held: boolean;
  /** Its stretch of the line down the dates. */
  side: { ahead: boolean; first: boolean; last: boolean } | null;
  /** The first date after the paper's own day, which that day's line stands over. */
  next: boolean;
  later: boolean;
}

function OneRow({ of: row, endIs, opens, ends, held, side, next, later }: OneRowProps) {
  const { c, letters } = useLook();
  const { days, gap, at, over } = useColumns();
  const wide = at > 0;
  const middle = AIR + letters('body').lineHeight / 2;
  const weight = later ? '500' : '600';
  const { end } = row;
  const day = row.day.text ? <Said of={overDay(row.day)} opens={opens} weight={weight} tone={row.dayIs === 'passed' ? 'lateInk' : row.dayIs === 'none' ? 'mute' : 'ink'} figures balance={false} /> : null;
  const state = row.state && <Said of={wide ? inOne(row.state) : row.state} opens={opens} balance={false} />;
  const content = (
    <>
      {over ? null : (
        <View role="cell" style={{ width: days + gap, paddingEnd: gap }}>
          {day}
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, paddingStart: side ? LINE : 0 }}>
        {over && day ? <View role="cell">{day}</View> : null}
        <View role="rowheader">
          {wide && state ? (
            <Words balance={false}>
              <Words weight={weight}>{row.name}</Words>
              {'\u2002'}
              {state}
            </Words>
          ) : (
            <Words weight={weight} record="whole" balance={false}>
              {row.name}
            </Words>
          )}
          {wide ? null : state}
          {row.note ? <Said of={row.note} opens={opens} as="note" tone="mute" balance={false} /> : null}
        </View>
        {!wide && end ? (
          <View role="cell">
            <Words as="note" tone="mute" balance={false}>
              {endIs && `${endIs}: `}
              <Said of={end} opens={opens} />
            </Words>
          </View>
        ) : null}
      </View>
      {wide && ends ? (
        <View role="cell" style={{ maxWidth: '36%', paddingStart: gap }}>
          {end ? <Said of={end} opens={opens} as="note" tone="mute" align="end" figures balance={false} style={{ paddingTop: 3 }} /> : null}
        </View>
      ) : null}
    </>
  );
  return (
    <View role="row" style={{ flexDirection: 'row', paddingVertical: AIR, borderTopWidth: 1, borderColor: next ? 'transparent' : c.hair }}>
      {side ? (
        <View aria-hidden style={{ position: 'absolute', start: 0, end: 0, top: 0, bottom: 0 }}>
          {side.first ? null : <Side ahead={side.ahead} to={middle} />}
          {side.last ? null : <Side ahead={side.ahead} from={middle} />}
          <View style={{ position: 'absolute', start: days + gap, top: middle - MARK / 2, width: MARK, height: MARK, alignItems: 'center', justifyContent: 'center' }}>
            {row.mark === 'dot' ? <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: c.ink, backgroundColor: c.raised }} /> : <Diamond state={row.mark === 'done' ? 'met' : 'promised'} />}
          </View>
        </View>
      ) : null}
      {held ? <HeldBack row>{content}</HeldBack> : content}
    </View>
  );
}

/** The paper's own day, across its dates. */
function Now({ of, first = false, last = false }: { of: PaperDates['now']; first?: boolean; last?: boolean }) {
  const { c, letters } = useLook();
  const { days, over } = useColumns();
  const middle = letters('small').lineHeight / 2 + 2;
  return (
    <View role="row" style={{ paddingVertical: 2, borderTopWidth: first ? 1 : 0, borderColor: c.hair }}>
      {first ? null : <Side ahead={false} to={middle} />}
      {last ? null : <Side ahead from={middle} />}
      {/* On a sheet too narrow for all three, what day it is goes under the end of its line. */}
      <View role="cell" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: over ? 'wrap' : 'nowrap' }}>
        <View style={over ? { paddingStart: LINE, paddingEnd: 12 } : { minWidth: days, paddingEnd: 12 }}>
          <Words as="small" weight="600" piece figures>
            {of.day}
          </Words>
        </View>
        <View aria-hidden style={{ flex: 1, minWidth: 16, height: 2, borderRadius: 1, backgroundColor: c.ink }} />
        <Words as="small" piece style={{ paddingStart: 12, marginStart: 'auto' }}>
          {of.words}
        </Words>
      </View>
    </View>
  );
}
