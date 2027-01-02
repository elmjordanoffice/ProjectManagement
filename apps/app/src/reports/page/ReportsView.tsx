import type { ReactNode } from 'react';
import { View } from 'react-native';
import { daysLate, formatNumber, interpolate, names, personName, pluralise, reportKindName, reportsPageWords, slipDay, slipLateness } from '@almodeer/i18n';
import { CountList, DayCards, FigureLine, FootLinks, Go, GroupHeading, LeadFoot, LeadLine, PageHead, Row, Rows, Second, Tile, TilePage, useLook, WithDrawing, Words } from '../../kit';
import { Stone } from '../../drawings';
import { useProjectManager } from '../../living/outgoing/useOutgoingPage';
import { PAGE_HREF } from '../../shell/nav';
import { useSession } from '../../state/session';
import { AsSponsor, AsSponsorBelow } from '../../status/AsSponsor';
import type { ReportListRow, ReportsList } from '../data';
import { PrepareNow, ReportNow } from '../ReportNow';
import type { OwedDay } from './NewReport';
import { daysOf, leadOf, othersWaiting, type Lead, type Reports } from './compose';
import { reportPage, REPORTS_PAGE } from './hrefs';
import { NothingOwed, Owed, type useOwed } from './Owed';
import { OwnReports } from './OwnReports';
import { ReportCover } from './ReportCover';
import { dayCard, forWhom, reportNamed, reportSpan, reportsTitle } from './words';

/** The days that stand on the page itself. */
const DAYS = 3;
/** The other waiting reports that stand on the page itself. */
const FEW = 3;

/** The managers' page of reports. */
export function ReportsView({ of, others, owed, clients, onNew }: { of: Reports; others: ReportsList['others']; owed: ReturnType<typeof useOwed>; clients: number; onNew: (owed?: OwedDay) => void }) {
  const { locale, layout } = useLook();
  const w = reportsPageWords(locale);
  const { project, projectRole } = useSession();
  const readOnly = !!project?.archivedOn;
  const lead = leadOf(of);
  const rest = othersWaiting(of, lead);
  // The days that come, with the last one that went before them. While none comes, what went out has a tile of its own.
  const all = daysOf(of, DAYS);
  const days = all.some(({ is }) => is !== 'sent') ? all : [];
  const given = days.length + of.sent.length + others.length > 0;
  // While it is asked how often a report is owed there are only the answers to show: they stand across the page, under the lead.
  const beside = !owed.nothing && !owed.rhythms.length;
  // The client's own report is one press, wherever the first tile isn't about it already; any other is asked for in the panel. Both
  // stand in the page's own line, or on a phone under the first action.
  const phone = layout === 'phone';
  const ofClient = ('report' in lead && lead.report ? lead.report : 'rule' in lead ? lead.rule : null)?.kind === 'client_progress';
  const another =
    readOnly || (lead.is === 'first' && !clients) ? null : (
      <>
        {lead.is === 'first' || (ofClient && clients < 2) ? null : <ReportNow small={!phone} />}
        <Second small={!phone} onPress={() => onNew()}>
          {w.go.another}
        </Second>
      </>
    );
  return (
    <TilePage
      head={
        <PageHead
          title={reportsTitle(locale, of, lead, projectRole === 'manager')}
          line={projectRole === 'manager' ? w.line : w.lineOther}
          end={
            phone ? undefined : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 8, maxWidth: '100%' }}>
                <AsSponsor />
                {another}
              </View>
            )
          }
          below={phone ? <AsSponsorBelow /> : undefined}
        />
      }
    >
      <LeadReport size={beside ? 'lead' : 'full'} lead={lead} today={of.today} approves={projectRole === 'manager'} readOnly={readOnly} clients={clients} onNew={onNew} another={phone ? another : null} />
      {owed.nothing ? null : <Owed size={beside ? 'beside' : 'full'} of={owed} today={of.today} rules={of.rules} readOnly={readOnly} />}
      {rest.length ? <Waiting of={rest} today={of.today} /> : null}
      {given || owed.nothing ? (
        <>
          <GroupHeading>{w.groups.out}</GroupHeading>
          {days.length || owed.nothing ? (
            <Tile size={given ? 'lead' : 'full'} name={w.days.name}>
              {days.length ? <DayCards none={w.days.none} cards={days.map((day) => dayCard(locale, day))} /> : null}
              {owed.nothing ? (
                <View style={{ paddingTop: days.length ? 14 : 6 }}>
                  <NothingOwed />
                </View>
              ) : null}
            </Tile>
          ) : null}
          {given ? <Given of={of} others={others.length} size={days.length || owed.nothing ? 'beside' : 'full'} /> : null}
        </>
      ) : null}
      <OwnReports manages={!readOnly} under={w.groups.time} />
      <FootLinks
        ways={[
          ...(owed.nothing ? [] : [{ words: w.foot.communication, href: '/plan/stakeholders?view=communication' }]),
          { words: w.foot.documents, href: PAGE_HREF.documents },
        ]}
      />
    </TilePage>
  );
}

/** The whole width where nothing stands beside it. */
type LeadSize = 'lead' | 'full';

/** The report that needs somebody first, or the way to the next one. */
function LeadReport({ size, lead, today, approves, readOnly, clients, onNew, another }: { size: LeadSize; lead: Lead; today: string; approves: boolean; readOnly: boolean; clients: number; onNew: (owed?: OwedDay) => void; another: ReactNode }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  const at = { locale, today };
  if (lead.is === 'late') {
    const { report, rule } = lead;
    const of = report ?? rule!;
    const kind = reportKindName(locale, of.kind);
    return (
      <Tile tone="lead" size={size}>
        <LeadLine figure={formatNumber(locale, lead.days)} words={`${pluralise(locale, w.lead.late, lead.days)}: ${kind}`} />
        <Words tone="mute" style={{ marginTop: 10 }}>
          {[forWhom(locale, of), interpolate(w.lead.wasDue, { date: slipDay(at, lead.on) })].filter(Boolean).join(locale === 'ar' ? '، ' : '. ')}
        </Words>
        {report ? <Open report={report} approves={approves} beside={another} /> : readOnly ? null : <PrepareOwed rule={rule!} on={lead.on} onNew={onNew} beside={another} />}
      </Tile>
    );
  }
  if (lead.is === 'next')
    return (
      <Tile tone="lead" size={size}>
        {lead.days === 0 ? <LeadLine words={w.lead.today} /> : <LeadLine figure={formatNumber(locale, lead.days)} words={pluralise(locale, w.lead.next, lead.days)} />}
        <Words weight="600" style={{ marginTop: 12 }}>
          {[reportKindName(locale, lead.rule.kind), slipDay(at, lead.on)].join(locale === 'ar' ? '، ' : ', ')}
        </Words>
        <Words tone="mute">{[forWhom(locale, lead.rule), lead.rule.nextPutAway ? null : w.lead.coming].filter(Boolean).join('. ')}</Words>
        {readOnly ? null : <PrepareOwed rule={lead.rule} on={lead.on} onNew={onNew} beside={another} />}
      </Tile>
    );
  if (lead.is === 'first')
    return (
      <Tile tone="lead" size={size}>
        <LeadLine words={lead.another ? w.lead.another : w.lead.first} />
        <Words tone="mute" style={{ marginTop: 10 }}>
          {w.lead.firstNote}
        </Words>
        {readOnly ? null : clients ? (
          <LeadFoot>
            <ReportNow look="go" arrow />
            {another}
          </LeadFoot>
        ) : (
          <Prepare onNew={() => onNew()}>{w.go.prepare}</Prepare>
        )}
      </Tile>
    );
  return <OneReport size={size} report={lead.report} today={today} approves={approves} beside={another} />;
}

const Prepare = ({ children, onNew, beside }: { children: string; onNew: () => void; beside?: ReactNode }) => (
  <LeadFoot>
    <Go arrow landing="new-report" onPress={onNew}>
      {children}
    </Go>
    {beside}
  </LeadFoot>
);

/** The report that a rule asks for, made in one press. One of a milestone is asked for in the panel, where the milestone is chosen. */
const PrepareOwed = ({ rule, on, onNew, beside }: OwedDay & { onNew: (owed: OwedDay) => void; beside: ReactNode }) => {
  const { go } = reportsPageWords(useLook().locale);
  return rule.kind === 'milestone_closure' ? (
    <Prepare onNew={() => onNew({ rule, on })} beside={beside}>
      {go.prepareNow}
    </Prepare>
  ) : (
    <LeadFoot>
      <PrepareNow rule={rule} on={on} />
      {beside}
    </LeadFoot>
  );
};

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
function OneReport({ size, report, today, approves, beside }: { size: LeadSize; report: ReportListRow; today: string; approves: boolean; beside: ReactNode }) {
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
    <Tile tone="lead" size={size}>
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

/** A report in a list of the ones that wait. The ones to approve are marked. */
export function WaitingRow({ of, today }: { of: ReportListRow; today: string }) {
  const { locale } = useLook();
  const { states } = reportsPageWords(locale).waiting;
  const { name, typed } = reportNamed(locale, of);
  const late = of.late && of.occursOn ? daysLate(of.occursOn, today) : 0;
  return (
    <Row
      name={typed ? name : <>{name}</>}
      note={[forWhom(locale, of), reportSpan({ locale, today }, of.period)].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')}
      open={{ href: reportPage(of.id) }}
      caret
      end={
        late ? (
          <Words as="note" weight="600" tone="lateInk">
            {slipLateness(locale, late)}
          </Words>
        ) : of.status === 'approved' ? (
          <Words as="note" weight="600" tone="mute">
            {states.approved}
          </Words>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
            <Stone state="risk" />
            <Words as="note" weight="600">
              {states.draft}
            </Words>
          </View>
        )
      }
    />
  );
}

/** How many have gone, and to whom the last one went; and the other papers: payment requests, change requests, closure packs. */
function Given({ of: { sent, today }, others, size }: { of: Reports; others: number; size: 'beside' | 'full' }) {
  const { locale } = useLook();
  const { sent: w, others: papers } = reportsPageWords(locale);
  const gone = sent.filter((r) => r.status === 'sent');
  const last = gone[0];
  return (
    <Tile size={size} name={w.name} tone={gone.length ? 'agreed' : 'plain'} open={sent.length ? { href: `${REPORTS_PAGE}?view=sent`, words: w.all } : undefined}>
      {last ? (
        <>
          <FigureLine value={formatNumber(locale, gone.length)} words={pluralise(locale, w.count, gone.length)} note={interpolate(w.last, { date: slipDay({ locale, today }, last.sentOn!) })} />
          <Words as="note" tone="mute" style={{ marginTop: 8 }}>
            {interpolate(w.to, { names: names(locale, last.recipients.map((r) => r.name)) })}
          </Words>
        </>
      ) : (
        <Words tone="mute" style={{ marginTop: 6 }}>
          {sent.length ? pluralise(locale, w.opened, sent.length) : w.none}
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
