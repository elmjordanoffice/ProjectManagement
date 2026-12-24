/** Reports for whoever they are sent to: the latest first, then the ones before it. Nothing here says what is still being written. */
import { interpolate, pluralise, reportsPageWords, slipDay, type Locale } from '@almodeer/i18n';
import { Go, LeadFoot, LeadLine, PageHead, Rows, Tile, TilePage, useLook, WithDrawing, Words } from '../../kit';
import type { ReportsList } from '../data';
import type { Reports } from './compose';
import { reportPage, REPORTS_PAGE } from './hrefs';
import { OtherRow, SentRow } from './ListOfReports';
import { OwnReports } from './OwnReports';
import { ReportCover } from './ReportCover';
import { reportNamed, reportSpan } from './words';

/** The earlier ones that stand on the page itself. */
const FEW = 4;

export function ToYou({ of, others }: { of: Reports; others: ReportsList['others'] }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  return (
    <TilePage head={<PageHead title={sentToYou(locale, of)} line={w.lineReader} />}>
      {of.sent.length ? (
        <SentTiles of={of} />
      ) : (
        <Tile size="full">
          <Words tone="mute">{w.reader.empty}</Words>
        </Tile>
      )}
      {others.length ? (
        <Tile size="full" name={w.others.name}>
          <Rows label={w.others.name}>
            {others.slice(0, FEW).map((o) => (
              <OtherRow key={o.id} of={o} today={of.today} brief />
            ))}
          </Rows>
        </Tile>
      ) : null}
      <OwnReports manages={false} />
    </TilePage>
  );
}

/** "2 reports for you". */
export const sentToYou = (locale: Locale, { sent }: Pick<Reports, 'sent'>): string => {
  const { title } = reportsPageWords(locale);
  return sent.length ? pluralise(locale, title.readers, sent.length) : title.noneForYou;
};

/** The latest report with its first page beside it, and the ones before it. */
export function SentTiles({ of }: { of: Reports }) {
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
      {latest.sentOn ? <Words tone="mute">{interpolate(w.sent.on, { date: slipDay(at, latest.sentOn) })}</Words> : null}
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
