/** The whole list behind a tile: every report that waits, every one that was given with who got it, and the other papers that went out. */
import { interpolate, names, personName, reportsPageWords, slipDay } from '@almodeer/i18n';
import { Lines, Panel, Row, Rows, useLook, Words } from '../../kit';
import type { ReportListRow, ReportsList } from '../data';
import type { Reports } from './compose';
import { paperPage, reportPage } from './hrefs';
import { WaitingRow } from './ReportsView';
import { answerDay, forWhom, reportNamed, reportSpan } from './words';

export function ListOfReports({ open, of, others, onClose }: { open: 'drafts' | 'sent' | 'others' | null; of: Reports; others: ReportsList['others']; onClose: () => void }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  const title = open === 'others' ? w.others.name : open === 'drafts' ? w.waiting.all : w.sent.name;
  const none = open === 'others' ? w.others.none : open === 'sent' ? w.sent.none : w.title.none;
  const rows =
    open === 'drafts'
      ? of.waiting.map((r) => <WaitingRow key={r.id} of={r} today={of.today} />)
      : open === 'sent'
        ? of.sent.map((r) => <SentRow key={r.id} of={r} today={of.today} />)
        : others.map((o) => <OtherRow key={o.id} of={o} today={of.today} />);
  return (
    <Panel open={open !== null} onClose={onClose} title={title}>
      {rows.length ? <Rows label={title}>{rows}</Rows> : <Words tone="mute">{none}</Words>}
    </Panel>
  );
}

/** A report that went out: for whom, the days it covers, when it went and to whom, and who marked it. `brief`, to whoever got it: the days it covers and when it came. */
export function SentRow({ of, today, brief = false }: { of: ReportListRow; today: string; brief?: boolean }) {
  const { locale } = useLook();
  const { sent: w } = reportsPageWords(locale);
  const at = { locale, today };
  const { name, typed } = reportNamed(locale, of);
  const date = of.sentOn ? slipDay(at, of.sentOn) : null;
  const day = date ? interpolate(w.on, { date }) : null;
  const notes = brief ? [reportSpan(at, of.period), day].filter((line) => line !== null) : [
    [forWhom(locale, of), reportSpan(at, of.period)].filter(Boolean).join(locale === 'ar' ? '، ' : ', '),
    date && of.recipients.length ? interpolate(w.onTo, { date, names: names(locale, of.recipients.map((r) => r.name)) }) : (day ?? w.byLink),
    of.sentBy ? interpolate(w.by, { name: personName(locale, of.sentBy) }) : null,
  ].filter((line) => line !== null);
  return <Row name={typed ? name : <>{name}</>} note={<Lines of={notes} />} open={{ href: reportPage(of.id) }} caret />;
}

export function OtherRow({ of, today, brief = false }: { of: ReportsList['others'][number]; today: string; brief?: boolean }) {
  const { locale } = useLook();
  const { sent: w } = reportsPageWords(locale);
  const notes = [answerDay({ locale, today }, of), of.party && !brief ? forWhom(locale, { party: of.party, audience: null }) : null, of.sentOn ? interpolate(w.on, { date: slipDay({ locale, today }, of.sentOn) }) : null, of.sentBy && !brief ? interpolate(w.by, { name: personName(locale, of.sentBy) }) : null].filter((line) => line !== null);
  return <Row name={of.title} note={<Lines of={notes} />} open={{ href: paperPage(of) }} caret />;
}
