import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { decisionCounts, sponsorAsked } from '@almodeer/domain';
import { commitmentPageWords, runWords } from '@almodeer/i18n';
import { useCommitments, type CommitmentsData } from '../commitments/data';
import { useAsks } from '../commitments/page/useAsks';
import { calendarOf, later, useSayWhen } from '../commitments/page/useSayWhen';
import { piecesOf } from '../commitments/page/view';
import { useNotHeard } from '../foresight/data';
import { Act, Brief, Loading, NotLoaded, useInFrame, useLook, Words } from '../kit';
import { useDecisionLog } from '../money/data';
import { usePlan, usePlanLive, type PlanSnapshot } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { usePrepareRegisters } from '../registers/data';
import { LANDING, useNav, type PageItem } from '../shell/nav';
import { MovedPanel, useMoved } from '../since/MovedPanel';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { RunView, type RunPage } from './RunView';
import { contractDays, leadOf, startedCounts } from './view';

/** How far ahead a commitment nobody has said anything of is asked about. */
const SOON = 7;

/** /run: what is late and what would move it. A space the person doesn't have opens Today; one with a single page opens that page. */
export function RunHome() {
  const { spaces } = useNav();
  const run = spaces.find((s) => s.key === 'run');
  if (!run) return <Redirect href={LANDING as never} />;
  if (!run.home) return <Redirect href={run.href as never} />;
  return <Home pages={run.pages} />;
}

function Home({ pages }: { pages: readonly PageItem[] }) {
  const { m } = useLook();
  const list = useCommitments();
  const plan = usePlan();
  usePlanLive();
  // Opening Run keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  useInFrame({ name: m.nav.spaces.run });
  const failed = [list, plan].find((q) => q.isError && !q.data);
  if (failed) return <Brief name={m.nav.spaces.run} top={<NotLoaded error={failed.error} onRetry={() => void failed.refetch()} />} />;
  if (!list.data || !plan.data) return <Brief name={m.nav.spaces.run} top={<Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 340 }, { kind: 'button' }]} />} />;
  return <Loaded data={list.data} plan={plan.data} readAt={new Date(list.dataUpdatedAt)} pages={pages} />;
}

function Loaded({ data, plan, readAt, pages }: { data: CommitmentsData; plan: PlanSnapshot; readAt: Date; pages: readonly PageItem[] }) {
  const { locale } = useLook();
  const { projectRole } = useSession();
  const manages = useManages();
  const task = useTaskSheet();
  const w = runWords(locale, data.today);
  const cw = commitmentPageWords(locale, data.today);
  const pieces = useMemo(() => piecesOf(data, plan.tasks, { manages, dated: projectRole === 'sponsor' }), [data, plan.tasks, manages, projectRole]);
  const asks = useAsks(cw, pieces);
  const say = useSayWhen(cw, pieces, plan);
  const { query: heard } = useNotHeard();
  const moved = useMoved('run');
  const [looking, setLooking] = useState(false);
  const soon = later(data.today, SOON);
  const unheard = (heard.data?.lines ?? []).flatMap((l) => (l.kind === 'commitment' && l.neededOn <= soon && !l.asked ? (pieces.byId.get(l.recordId) ?? []) : [])).filter((c) => c.state !== 'late' && c.state !== 'done');
  const lines = useLines(data, pieces);
  const lead = leadOf(pieces, unheard.length);
  return (
    <RunView
      w={w}
      cw={cw}
      pieces={pieces}
      lead={lead}
      unheard={unheard}
      asks={asks}
      sayFor={say.sayFor}
      onSay={say.onSay}
      onOpen={task.open}
      calendar={calendarOf(plan.calendar.workingWeekdays, plan.calendar.holidays)}
      contract={contractDays(plan.tasks)}
      // The way to Commitments stands with what is said of them, so only a project with none has it among the other pages.
      pages={pages.filter((page) => page.key !== 'commitments' || lead.kind === 'none').map(lines)}
      end={
        moved ? (
          <Act small onPress={() => setLooking(true)}>
            {w.movedSince(moved.count, moved.since)}
          </Act>
        ) : (
          <Words as="note" tone="mute">
            {w.updatedAt(readAt)}
          </Words>
        )
      }
    >
      {say.panel}
      {looking && moved ? <MovedPanel space="run" view={moved.view} onClose={() => setLooking(false)} /> : null}
    </RunView>
  );
}

/** The one line of each page that matters: what is live on it, or what it is for where nothing of it is counted here. */
function useLines(data: CommitmentsData, pieces: ReturnType<typeof piecesOf>): (page: PageItem) => RunPage {
  const { locale, m } = useLook();
  const { projectRole } = useSession();
  const w = runWords(locale, data.today);
  const decisions = useDecisionLog().data;
  const { query: heard } = useNotHeard();
  return (page) => {
    const usual = page.line?.(m, locale, { approves: projectRole === 'manager' }) ?? null;
    const line = () => {
      if (page.key === 'tasks') return w.startedBy(startedCounts(data.commitments, pieces));
      if (page.key === 'runDecisions' && decisions) {
        const c = decisionCounts(decisions.decisions, decisions.today);
        return w.decisionsOf({ lookBack: c.toLookBack, open: c.toMake, decides: decisions.canDecide, withSponsor: c.withSponsor, sponsor: sponsorAsked(decisions.decisions) });
      }
      if (page.key === 'notHeard' && heard.data) return w.notHeard(heard.data.lines.map((l) => ({ name: l.kind === 'party' && l.party ? l.party.name : l.name, last: l.lastWordOn })));
      return usual;
    };
    return { key: page.key, name: page.label(m), line: line(), href: page.href };
  };
}
