import type { ReactNode } from 'react';
import { View } from 'react-native';
import { headlines } from '@almodeer/i18n';
import { dueSince, type Matter } from '@almodeer/domain';
import { BackTo, Band, Brief, Heading, LargeThing, Loading, NotLoaded, Panel, Pile, useInFrame, useLook, Words } from '../../kit';
import { HowWeKnow } from '../../status/HowWeKnow';
import { Talk } from '../../status/Talk';
import { useBenefits, useBenefitsDue } from '../../benefits/data';
import { useSponsorHome, type SponsorHome } from '../../status/data';
import { WriteNote } from '../../status/WriteNote';
import { SPACE_HOME } from '../../shell/navOrder';
import { useSession } from '../../state/session';
import { domProps } from '../../ui/web';
import { AsideActs, AsideBody } from '../AsideParts';
import { DayProvider, useDayPage, useSays } from '../day';
import { useDay, type Day } from '../dayData';
import { Ends } from '../Ends';
import { Panels } from '../Panels';
import { AsidePart, NoDay, SmallFoot, useStrip } from '../Parts';
import { Asks, useSponsorWords } from './Asks';
import { DatesAndRisks, useNews } from './Rest';
import { sponsorLead, valueDue, waitingFirst, type DecideMatter } from './sponsor';
import { Standing, standsAlone, useStanding, useStart, WaysIn } from './Standing';

/**
 * Today for the sponsor: what waits for their decision, answered where it stands; how the project stands against what was
 * promised; the contract's other dates and what could move them; then their other projects.
 */
export function SponsorToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const project = useSession().projects.find((p) => p.id === projectId);
  const archived = !!project?.archivedOn;
  const read = useDay(projectId, { plan: false, matters: !archived });
  const home = useSponsorHome(projectId);
  const due = useBenefitsDue(projectId, archived).data?.lines;
  // An archived project has no matters. How it ended can still be read, and what its benefits came to is still asked for.
  const day: Day = archived && home.data && due ? { ...read, list: { project: project!, role: 'sponsor', today: home.data.today, matters: due.map(valueDue), later: [], comingUp: [], people: 0 } } : read;
  // The decisions come first and stand by themselves. Without one, how the project stands is what the page says.
  const waits = day.list?.matters.some((matter) => matter.kind === 'decide' || matter.kind === 'value');
  if (!day.list || (!waits && !home.data)) return <NoDay name={m.nav.spaces.today} read={!day.list && !archived ? day.read : home} />;
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay home={home} />
      <Panels />
    </DayProvider>
  );
}

/**
 * The same page as the managers read it from Report, before the sponsor does: what waits is the sponsor's, so its buttons are
 * there and do nothing, and the one thing to change is the note beside the status.
 */
export function SponsorPreview({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false });
  const home = useSponsorHome(projectId);
  const benefits = useBenefits();
  const name = m.sponsor.report.pages.sponsorView;
  if (!read.list || !home.data) return <NoDay name={name} read={read.list ? home : read.read} />;
  const matters = home.data.asks.map((ask): Matter => ({ kind: 'decide', key: `decide:${ask.id}`, parts: [`decide:${ask.id}`], state: ask.late ? 'late' : 'open', on: ask.decideBy, ask }));
  // A sponsor is asked for the values of the benefits they own.
  const values = (benefits.data?.benefits ?? []).flatMap((b) => (b.owner && b.owner.name === home.data.sponsorName && b.due.length && b.measure ? [valueDue({ benefitId: b.id, label: b.label, title: b.title, every: b.measure.every, period: b.due[0]!, since: dueSince(b.due[0]!), periods: b.due.length })] : []));
  const day: Day = { ...read, list: { ...read.list, role: 'sponsor', matters: [...matters, ...values] } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay home={home} preview={{ of: name, sponsor: home.data.sponsorName }} />
    </DayProvider>
  );
}

/** What is there to be read and not pressed. */
const Inert = ({ on, children }: { on: boolean; children: ReactNode }) => (on ? <View {...domProps({ inert: true })} pointerEvents="none">{children}</View> : children);

function TheDay({ home, preview }: { home: ReturnType<typeof useSponsorHome>; preview?: { of: string; sponsor: string | null } }) {
  const { layout, m } = useLook();
  const { me, over, projectId, say: words, shut, today, visit } = useDayPage();
  const { held, projectRole } = useSession();
  const say = useSponsorWords();
  const phone = layout === 'phone';
  const name = preview?.of ?? m.nav.spaces.today;
  const report = { words: m.nav.spaces.report, href: SPACE_HOME.report! };
  useInFrame({ name, back: preview ? report : null });
  const strip = useStrip();
  const lead = sponsorLead(visit.shown, visit.settled);
  const asks = waitingFirst(visit.shown.filter((matter): matter is DecideMatter => matter.kind === 'decide'), visit.settled);
  const others = held.projects.filter((p) => p.id !== projectId);
  const values = visit.shown.filter((matter) => matter.kind === 'value' && !(lead.kind === 'value' && lead.matter.key === matter.key));
  const data = home.data;
  const start = useStart();
  const news = useNews({ preview: !!preview });
  // A project whose plan and money aren't in yet has nothing under its large thing.
  const alone = lead.kind === 'status' && !preview && !!data && standsAlone(data, start);
  return (
    <>
      <Brief
        name={words.greet(new Date().getHours(), preview ? (preview.sponsor ?? '') : me)}
        beside={words.day(today)}
        home={!preview || phone}
        back={preview ? <BackTo {...report} /> : undefined}
        ends={(others.length && !preview) || !data ? 'quiet' : 'paper'}
        end={strip ?? (phone ? <View /> : undefined)}
        top={
          <>
            {preview ? (
              <View style={{ marginBottom: 20 }}>
                <Words weight="600">{say.preview.banner}</Words>
                <Words as="note" tone="mute">
                  {say.preview.inert}
                </Words>
              </View>
            ) : null}
            <Inert on={!!preview}>
              {lead.kind === 'decide' ? <Decide n={lead.n} /> : lead.kind === 'value' ? <Value matter={lead.matter} /> : <Stands home={data!} />}
              {asks.length ? <Asks of={asks} managerName={data?.managerName ?? null} /> : null}
            </Inert>
            {values.length ? (
              <View style={{ marginTop: phone ? 36 : 44 }}>
                <Pile>
                  {values.map((matter) => (
                    <AsidePart key={matter.key} matter={matter} />
                  ))}
                </Pile>
              </View>
            ) : null}
          </>
        }
      >
        {alone ? null : (
          <Band ground="quiet">
            {data ? <Standing home={data} leads={lead.kind === 'status'} preview={!!preview} /> : home.isError ? <NotLoaded error={home.error} onRetry={() => void home.refetch()} /> : <Loading blocks={[{ kind: 'drawing', height: 260 }]} />}
            {preview && data ? (
              <View style={{ marginTop: phone ? 36 : 44 }}>
                <WriteNote projectId={projectId} canWrite={projectRole === 'manager'} />
              </View>
            ) : null}
          </Band>
        )}
        {data ? (
          <Band>
            <DatesAndRisks home={data} />
            {preview ? null : (
              <SmallFoot others={false} since={!news.length}>
                {alone ? <WaysIn small /> : null}
              </SmallFoot>
            )}
          </Band>
        ) : null}
        {others.length && !preview ? (
          <Band ground="quiet" close={!data}>
            <View role="region" aria-label={say.otherProjects(others.length)}>
              <Heading>{say.otherProjects(others.length)}</Heading>
              <View style={{ marginTop: 16 }}>
                <Ends of={others} today={today} label={say.otherProjects(others.length)} />
              </View>
            </View>
          </Band>
        ) : null}
      </Brief>
      {data ? <HowWeKnow open={over === 'know'} onClose={shut} view={data.status} budget={data.budget} /> : null}
      {asks.map(({ ask }) => (
        <Panel key={ask.id} open={typeof over === 'object' && over !== null && 'ask' in over && over.ask === ask.id} onClose={shut} title={say.ask} fills>
          <View style={{ gap: 20 }}>
            <Words as="name" record="whole">
              {ask.question}
            </Words>
            <Talk target={{ projectId, subjectType: 'decision', subjectId: ask.id, readers: { kind: 'decision' } }} />
          </View>
        </Panel>
      ))}
    </>
  );
}

function Decide({ n }: { n: number }) {
  const { locale } = useLook();
  return <LargeThing says={headlines.sponsor.decide({ locale, today: useDayPage().today }, { n })} />;
}

const Stands = ({ home }: { home: SponsorHome }) => <LargeThing says={useStanding(home)} />;

/** A benefit of the sponsor's own whose value is due, where no decision waits. */
function Value({ matter }: { matter: Extract<Matter, { kind: 'value' }> }) {
  const { layout } = useLook();
  const says = useSays();
  return (
    <>
      <LargeThing says={says(matter)} />
      <AsideBody matter={matter} lead above={layout === 'phone' ? 20 : 18} />
      <View style={{ marginTop: 24 }}>
        <AsideActs matter={matter} lead />
      </View>
    </>
  );
}
