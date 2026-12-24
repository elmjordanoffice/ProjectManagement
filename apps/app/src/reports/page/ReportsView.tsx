import type { ReactNode } from 'react';
import { View } from 'react-native';
import { formatNumber, interpolate, names, personName, pluralise, reportKindName, reportsPageWords, slipDay } from '@almodeer/i18n';
import { CountList, DayCards, FigureLine, FootLinks, Go, GroupHeading, LeadFoot, LeadLine, PageHead, Row, Rows, Second, Tile, TilePage, useLook, WithDrawing, Words, type DayCardsProps } from '../../kit';
import { useProjectManager } from '../../living/outgoing/useOutgoingPage';
import { PAGE_HREF } from '../../shell/nav';
import { useSession } from '../../state/session';
import type { ReportListRow, ReportsList } from '../data';
import { daysOf, leadOf, lateOnes, othersWaiting, type Lead, type ReportDay, type Reports } from './compose';
import { reportPage, REPORTS_PAGE } from './hrefs';
import { Owed } from './Owed';
import { OwnReports } from './OwnReports';
import { ReportCover } from './ReportCover';
import { forWhom, reportNamed, reportSpan } from './words';

/** The days that stand on the page itself. */
const DAYS = 3;
/** The other waiting reports that stand on the page itself. */
const FEW = 3;

/** The managers' page of reports. */
export function ReportsView({ of, others, onNew }: { of: Reports; others: ReportsList['others']; onNew: () => void }) {
  const { locale, layout } = useLook();
  const w = reportsPageWords(locale);
  const { project, projectRole } = useSession();
  const readOnly = !!project?.archivedOn;
  const lead = leadOf(of);
  const rest = othersWaiting(of, lead);
  const days = daysOf(of, DAYS);
  // Where a report waits, preparing another is the quieter way: in the page's own line, or on a phone under the first action.
  const phone = layout === 'phone';
  const another = readOnly || lead.is === 'first' || lead.is === 'next' || (lead.is === 'late' && !lead.report) ? null : (
    <Second small={!phone} onPress={onNew}>
      {w.go.prepareAnother}
    </Second>
  );
  return (
    <TilePage
      head={
        <PageHead
          title={useTitle(of, lead, projectRole === 'manager')}
          line={w.line}
          end={phone ? undefined : another}
        />
      }
    >
      <LeadReport lead={lead} today={of.today} approves={projectRole === 'manager'} readOnly={readOnly} onNew={onNew} another={phone ? another : null} />
      <Owed today={of.today} rules={of.rules} readOnly={readOnly} />
      {rest.length ? <Waiting of={rest} today={of.today} /> : null}
      {days.length || of.sent.length || others.length ? (
        <>
          <GroupHeading>{w.groups.out}</GroupHeading>
          <Tile size="lead" name={w.days.name}>
            <DayCards none={w.days.none} cards={days.map((day) => cardOf(day))} />
          </Tile>
          <Given of={of} others={others.length} />
        </>
      ) : null}
      <GroupHeading>{w.groups.time}</GroupHeading>
      <OwnReports manages={!readOnly} />
      <FootLinks
        ways={[
          { words: w.foot.communication, href: '/plan/stakeholders?view=communication' },
          { words: w.foot.documents, href: PAGE_HREF.documents },
          { words: w.foot.health, href: '/report/health' },
        ]}
      />
    </TilePage>
  );

  function cardOf(day: ReportDay): DayCardsProps['cards'][number] {
    const tone = ({ sent: 'agreed', late: 'late', waits: 'risk', ready: 'risk', next: 'time' } as const)[day.is];
    const whom = forWhom(locale, day);
    return { id: day.id, on: day.on, tone, name: reportKindName(locale, day.kind), note: [w.days[day.is], whom].filter(Boolean).join(locale === 'ar' ? '، ' : '. '), ...(day.report ? { open: { href: reportPage(day.report) } } : {}) };
  }
}

/** The one thing the page says: how many wait for the person who reads it, or the next day. */
function useTitle(of: Reports, lead: Lead, approves: boolean): string {
  const { locale } = useLook();
  const { title } = reportsPageWords(locale);
  const drafts = of.waiting.filter((r) => r.status === 'draft').length;
  switch (lead.is) {
    case 'late':
      return pluralise(locale, title.late, lateOnes(of).length);
    case 'approve':
      return pluralise(locale, approves ? title.approve : title.approveOther, drafts);
    case 'give':
      return pluralise(locale, title.give, of.waiting.length);
    case 'next':
      return lead.days === 0 ? title.today : interpolate(title.next, { date: slipDay({ locale, today: of.today }, lead.on) });
    case 'first':
      return title.none;
  }
}

/** The report that needs somebody first, or the way to the next one. */
function LeadReport({ lead, today, approves, readOnly, onNew, another }: { lead: Lead; today: string; approves: boolean; readOnly: boolean; onNew: () => void; another: ReactNode }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  const at = { locale, today };
  if (lead.is === 'late') {
    const { report, rule } = lead;
    const of = report ?? { ...rule!, audience: null };
    const kind = reportKindName(locale, of.kind);
    return (
      <Tile tone="lead" size="lead">
        <LeadLine figure={formatNumber(locale, lead.days)} words={`${pluralise(locale, w.lead.late, lead.days)}: ${kind}`} />
        <Words tone="mute" style={{ marginTop: 10 }}>
          {[forWhom(locale, of), interpolate(w.lead.wasDue, { date: slipDay(at, lead.on) })].filter(Boolean).join(locale === 'ar' ? '، ' : '. ')}
        </Words>
        {report ? <Open report={report} approves={approves} beside={another} /> : readOnly ? null : <Prepare onNew={onNew}>{w.go.prepareNow}</Prepare>}
      </Tile>
    );
  }
  if (lead.is === 'next')
    return (
      <Tile tone="lead" size="lead">
        {lead.days === 0 ? <LeadLine words={w.lead.today} /> : <LeadLine figure={formatNumber(locale, lead.days)} words={pluralise(locale, w.lead.next, lead.days)} />}
        <Words weight="600" style={{ marginTop: 12 }}>
          {[reportKindName(locale, lead.rule.kind), slipDay(at, lead.on)].join(locale === 'ar' ? '، ' : ', ')}
        </Words>
        <Words tone="mute">{[forWhom(locale, { party: lead.rule.party, audience: null }), w.lead.coming].filter(Boolean).join('. ')}</Words>
        {readOnly ? null : <Prepare onNew={onNew}>{w.go.prepareNow}</Prepare>}
      </Tile>
    );
  if (lead.is === 'first')
    return (
      <Tile tone="lead" size="lead">
        <LeadLine words={lead.another ? w.lead.another : w.lead.first} />
        <Words tone="mute" style={{ marginTop: 10 }}>
          {w.lead.firstNote}
        </Words>
        {readOnly ? null : <Prepare onNew={onNew}>{w.go.prepare}</Prepare>}
      </Tile>
    );
  return <OneReport report={lead.report} today={today} approves={approves} beside={another} />;
}

const Prepare = ({ children, onNew }: { children: string; onNew: () => void }) => (
  <LeadFoot>
    <Go arrow landing="new-report" onPress={onNew}>
      {children}
    </Go>
  </LeadFoot>
);

const Open = ({ report, approves, beside }: { report: ReportListRow; approves: boolean; beside: ReactNode }) => {
  const { go } = reportsPageWords(useLook().locale);
  return (
    <LeadFoot>
      <Go arrow href={reportPage(report.id)}>
        {report.status === 'approved' ? go.give[report.audience] : approves ? go.approve : go.read}
      </Go>
      {beside}
    </LeadFoot>
  );
};

/** A report with its first page beside it: what it is, for whom, which days it covers, and what it waits for. */
function OneReport({ report, today, approves, beside }: { report: ReportListRow; today: string; approves: boolean; beside: ReactNode }) {
  const { locale, layout } = useLook();
  const w = reportsPageWords(locale);
  const manager = useProjectManager();
  const at = { locale, today };
  const { name } = reportNamed(locale, report);
  const waits = report.status === 'approved' ? (report.sharedByLink ? w.lead.byLink : w.lead.approvedToday) : approves ? null : manager ? interpolate(w.lead.waitsFor, { name: personName(locale, manager) }) : w.lead.waits;
  const words = (
    <>
      <LeadLine words={name} />
      <Words tone="mute" style={{ marginTop: 10 }}>
        {forWhom(locale, report)}
      </Words>
      <Words tone="mute">{reportSpan(at, report.period)}</Words>
      {waits ? <Words style={{ marginTop: 10 }}>{waits}</Words> : null}
    </>
  );
  return (
    <Tile tone="lead" size="lead">
      {layout === 'phone' ? words : <WithDrawing width={148} drawing={<ReportCover of={report} today={today} width={148} />}>{words}</WithDrawing>}
      <Open report={report} approves={approves} beside={beside} />
    </Tile>
  );
}

/** The other reports that wait, each with what it waits for. */
function Waiting({ of, today }: { of: readonly ReportListRow[]; today: string }) {
  const { locale } = useLook();
  const { waiting: w } = reportsPageWords(locale);
  return (
    <Tile size="full" name={w.name} open={of.length > FEW ? { href: `${REPORTS_PAGE}?view=drafts`, words: w.all } : undefined}>
      <Rows label={w.name}>
        {of.slice(0, FEW).map((r) => (
          <WaitingRow key={r.id} of={r} today={today} />
        ))}
      </Rows>
    </Tile>
  );
}

/** A report in a list of the ones that wait. */
export function WaitingRow({ of, today }: { of: ReportListRow; today: string }) {
  const { locale } = useLook();
  const { states } = reportsPageWords(locale).waiting;
  const { name, typed } = reportNamed(locale, of);
  const late = of.late && of.occursOn ? daysBetween(of.occursOn, today) : 0;
  return (
    <Row
      name={typed ? name : <>{name}</>}
      note={[forWhom(locale, of), reportSpan({ locale, today }, of.period)].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')}
      open={{ href: reportPage(of.id) }}
      caret
      end={
        <Words as="note" weight="600" tone={late ? 'lateInk' : 'mute'}>
          {late ? pluralise(locale, states.late, late) : states[of.status === 'approved' ? 'approved' : 'draft']}
        </Words>
      }
    />
  );
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** How many have gone, and to whom the last one went; and the other papers: payment requests, change requests, closure packs. */
function Given({ of: { sent, today }, others }: { of: Reports; others: number }) {
  const { locale } = useLook();
  const { sent: w, others: papers } = reportsPageWords(locale);
  const gone = sent.filter((r) => r.status === 'sent');
  const last = gone[0];
  return (
    <Tile size="beside" name={w.name} tone={gone.length ? 'agreed' : 'plain'} open={sent.length ? { href: `${REPORTS_PAGE}?view=sent`, words: w.all } : undefined}>
      {last ? (
        <>
          <FigureLine value={formatNumber(locale, gone.length)} words={pluralise(locale, w.count, gone.length)} note={interpolate(w.last, { date: slipDay({ locale, today }, last.sentOn!) })} />
          <Words as="note" tone="mute" style={{ marginTop: 8 }}>
            {interpolate(w.to, { names: names(locale, last.recipients.map((r) => r.name)) })}
          </Words>
        </>
      ) : (
        <Words tone="mute" style={{ marginTop: 6 }}>
          {w.none}
        </Words>
      )}
      {others ? (
        <View style={{ marginTop: 'auto', paddingTop: 8 }}>
          <CountList none="" rows={[{ id: 'others', count: others, words: pluralise(locale, papers.count, others), open: { href: `${REPORTS_PAGE}?view=others` } }]} />
        </View>
      ) : null}
    </Tile>
  );
}
