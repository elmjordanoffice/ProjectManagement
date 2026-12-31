/**
 * Reports for whoever they are sent to: a closure pack that they answer first, then the latest report, then the ones before
 * it. Nothing here says what is still being written.
 */
import type { ReactNode } from 'react';
import { interpolate, pluralise, reportsPageWords, slipDay } from '@almodeer/i18n';
import { Go, LeadFoot, LeadLine, PageHead, Rows, Tile, TilePage, useLook, WithDrawing, Words } from '../../kit';
import type { ReportsList } from '../data';
import type { Reports } from './compose';
import { paperPage, reportPage, REPORTS_PAGE } from './hrefs';
import { OtherRow, SentRow } from './ListOfReports';
import { OwnReports } from './OwnReports';
import { ReportCover } from './ReportCover';
import { answerDay, reportNamed, reportSpan, sentToYou, toAnswer, type Paper } from './words';

/** The earlier ones that stand on the page itself. */
const FEW = 4;

export function ToYou({ of, others }: { of: Reports; others: ReportsList['others'] }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  const asked = toAnswer(others);
  const rest = others.filter((o) => !asked.includes(o));
  return (
    <TilePage head={<PageHead title={sentToYou(locale, of, asked)} line={w.lineReader} />}>
      {asked.length ? <ToAnswer of={of} asked={asked} /> : of.sent.length ? <SentTiles of={of} /> : null}
      {rest.length ? (
        <Tile size="full" name={w.others.name}>
          <Rows label={w.others.name}>
            {rest.slice(0, FEW).map((o) => (
              <OtherRow key={o.id} of={o} today={of.today} brief />
            ))}
          </Rows>
        </Tile>
      ) : null}
      <OwnReports manages={false} />
    </TilePage>
  );
}

/** The pack that whoever reads this answers, with the day it is asked for by, and the reports beside it. Another pack stands under the first. */
export function ToAnswer({ of, asked, under }: { of: Reports; asked: readonly Paper[]; /** What stands right after the tile with the action. */ under?: ReactNode }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  const at = { locale, today: of.today };
  const [first, ...more] = asked;
  if (!first) return null;
  return (
    <>
      <Tile tone="lead" size={of.sent.length ? 'lead' : 'full'}>
        <LeadLine words={first.title} />
        <Words weight="600" style={{ marginTop: 10 }}>
          {answerDay(at, first)}
        </Words>
        {first.sentOn ? <Words tone="mute">{interpolate(w.sent.on, { date: slipDay(at, first.sentOn) })}</Words> : null}
        <LeadFoot>
          <Go arrow href={paperPage(first)}>
            {w.answer.go}
          </Go>
        </LeadFoot>
      </Tile>
      {under}
      {of.sent.length ? (
        <Tile size="beside" name={w.answer.reports} open={of.sent.length > FEW ? { href: `${REPORTS_PAGE}?view=sent`, words: w.sent.all } : undefined}>
          <Rows label={w.answer.reports}>
            {of.sent.slice(0, FEW).map((r) => (
              <SentRow key={r.id} of={r} today={of.today} brief />
            ))}
          </Rows>
        </Tile>
      ) : null}
      {more.length ? (
        <Tile size="full" name={pluralise(locale, w.title.answer, more.length)}>
          <Rows label={pluralise(locale, w.title.answer, more.length)}>
            {more.map((o) => (
              <OtherRow key={o.id} of={o} today={of.today} brief />
            ))}
          </Rows>
        </Tile>
      ) : null}
    </>
  );
}

/** The latest report with its first page beside it, and the ones before it. `dated`: nothing before it has said the day it came. */
export function SentTiles({ of, dated = true, under }: { of: Reports; dated?: boolean; /** What stands right after the tile with the action. */ under?: ReactNode }) {
  const { locale, layout } = useLook();
  const w = reportsPageWords(locale);
  const [latest, ...earlier] = of.sent;
  const at = { locale, today: of.today };
  if (!latest) return null;
  const words = (
    <>
      <LeadLine words={reportNamed(locale, latest).name} />
      <Words tone="mute" style={{ marginTop: 10 }}>
        {reportSpan(at, latest.period)}
      </Words>
      {dated && latest.sentOn ? <Words tone="mute">{interpolate(w.sent.on, { date: slipDay(at, latest.sentOn) })}</Words> : null}
    </>
  );
  return (
    <>
      <Tile tone="lead" size={earlier.length ? 'lead' : 'full'}>
        {layout === 'phone' ? words : <WithDrawing width={148} drawing={<ReportCover of={latest} today={of.today} width={148} />}>{words}</WithDrawing>}
        <LeadFoot>
          <Go arrow href={reportPage(latest.id)}>
            {w.go.read}
          </Go>
        </LeadFoot>
      </Tile>
      {under}
      {earlier.length ? (
        <Tile size="beside" name={w.reader.earlier} open={earlier.length > FEW ? { href: `${REPORTS_PAGE}?view=sent`, words: w.sent.all } : undefined}>
          <Rows label={w.reader.earlier}>
            {earlier.slice(0, FEW).map((r) => (
              <SentRow key={r.id} of={r} today={of.today} brief />
            ))}
          </Rows>
        </Tile>
      ) : null}
    </>
  );
}
