import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { decisionCounts, readsTeamChannel, runsProject, sponsorAsked } from '@almodeer/domain';
import { commitmentPageWords, runWords, todayTalkWords } from '@almodeer/i18n';
import { useCommitments, type CommitmentsData } from '../commitments/data';
import { dateLetter } from '../commitments/page/dateLetter';
import { useAsks } from '../commitments/page/useAsks';
import { later, useSayWhen } from '../commitments/page/useSayWhen';
import { piecesOf } from '../commitments/page/view';
import { groupOf, logHeadline } from '../decisions/view';
import { useNotHeard } from '../foresight/data';
import { silencesOf } from '../foresight/heard/read';
import { Loading, NotLoaded, PageHead, Tile, TilePage, useLook, useTilesInFrame } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useDecisionLog } from '../money/data';
import { optionLabel, questionOf } from '../money/decisionWords';
import { usePlan, usePlanLive, type PlanSnapshot } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { usePrepareRegisters } from '../registers/data';
import { LANDING, useNav, type PageItem } from '../shell/nav';
import { MovedPanel, useMoved } from '../since/MovedPanel';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { Letters } from './Letters';
import { RunView, type RunPage } from './RunView';
import { askingOf, contractDays, decisionDays, leadOf, pastTheirDates, startedCounts } from './view';

/** How far ahead a commitment nobody has said anything of is asked about. */
const SOON = 7;

/** /run: what is late and what would move it. A space the person doesn't have opens Today; one with a single page opens that page. */
export function RunHome() {
  const { spaces } = useNav();
  const run = spaces.find((s) => s.key === 'run');
  if (!run) return <Redirect href={LANDING as never} />;
  if (!run.home) return <Redirect href={run.href as never} />;
  return <Home lines={run.lines} silences={run.pages.find((page) => page.key === 'notHeard')} />;
}

interface Pages {
  lines: readonly PageItem[];
  /** The view of Commitments that says what no word has come on, for whoever is offered it. */
  silences: PageItem | undefined;
}

function Home(pages: Pages) {
  const { m } = useLook();
  const list = useCommitments();
  const plan = usePlan();
  usePlanLive();
  // Opening Run keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  useTilesInFrame({ name: m.nav.spaces.run });
  // What waits for the reader stands first, so the page is drawn once it is known what does, and no tile changes its place.
  const decisions = useDecisionLog();
  const { query: heard } = useNotHeard();
  const failed = [list, plan].find((q) => q.isError && !q.data);
  if (list.data && plan.data && !decisions.isLoading && !heard.isLoading) return <Loaded data={list.data} plan={plan.data} readAt={new Date(list.dataUpdatedAt)} {...pages} />;
  return (
    <TilePage head={<PageHead title={m.nav.spaces.run} />}>
      <Tile size="full">{failed ? <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 340 }, { kind: 'button' }]} />}</Tile>
    </TilePage>
  );
}

function Loaded({ data, plan, readAt, lines, silences }: Pages & { data: CommitmentsData; plan: PlanSnapshot; readAt: Date }) {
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
  const [writing, setWriting] = useState<string | null>(null);
  const { away } = askingOf(pastTheirDates(pieces).first, pieces, asks, say.sayFor);
  const soon = later(data.today, SOON);
  const unheard = (heard.data?.lines ?? []).flatMap((l) => (l.kind === 'commitment' && l.neededOn <= soon && !l.asked ? (pieces.byId.get(l.recordId) ?? []) : [])).filter((c) => c.state !== 'late' && c.state !== 'done');
  const pageOf = usePageOf(data, plan.tasks, pieces, cw);
  const all = lines.map(pageOf);
  const silent = silences && pageOf(silences);
  const lead = leadOf(pieces, unheard.length);
  return (
    <RunView
      w={w}
      cw={cw}
      pieces={pieces}
      lead={lead}
      unheard={unheard}
      asks={asks}
      onWrite={setWriting}
      sayFor={say.sayFor}
      onSay={say.onSay}
      onOpen={task.open}
      contract={contractDays(plan.tasks)}
      // Commitments is behind the tile that draws them, so only a project with none has it among the other pages.
      lines={all}
      pages={[...all.filter((p) => p.key !== 'commitments' || lead.kind === 'none'), ...(silent?.holds ? [silent] : [])]}
      updated={w.updatedAt(readAt)}
      moved={moved ? { words: w.movedSince(moved.count, moved.since), onPress: () => setLooking(true) } : null}
    >
      {say.panel}
      {asks ? <Letters cw={cw} onAsked={(id, how) => asks.ask([id], how)} away={away} letterTo={(piece) => dateLetter(piece, { locale, language: data.letterLanguage, today: data.today })} reading={writing} onReading={setWriting} /> : null}
      {looking && moved ? <MovedPanel space="run" view={moved.view} onClose={() => setLooking(false)} /> : null}
    </RunView>
  );
}

/** Each page of the space with what is live on it, or what it is for where nothing of it is counted here. */
function usePageOf(data: CommitmentsData, tasks: PlanSnapshot['tasks'], pieces: ReturnType<typeof piecesOf>, cw: ReturnType<typeof commitmentPageWords>): (page: PageItem) => RunPage {
  const { locale, m } = useLook();
  const { orgRole, project, projectRole } = useSession();
  const w = runWords(locale, data.today);
  const talk = todayTalkWords(locale, data.today);
  const marks = useQuery(useTRPC().conversation.marks.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && readsTeamChannel({ orgRole, projectRole }) })).data;
  const decisions = useDecisionLog().data;
  const { query: heard } = useNotHeard();
  const silences = silencesOf(heard.data?.lines ?? []);
  return (page) => {
    const line = page.line?.(m, locale, { approves: projectRole === 'manager' }) ?? null;
    const at: RunPage = { key: page.key, name: page.label(m), href: page.href, line, fact: line ? { words: line, needs: false } : null };
    if (page.key === 'tasks') {
      const counts = startedCounts(tasks, data.commitments, pieces);
      return { ...at, fact: { words: w.startedLine(w.startedParts(counts).count), needs: false }, holds: { is: 'tasks', counts } };
    }
    if (page.key === 'commitments') return { ...at, fact: silences.length ? { words: w.heardCount(silences.length), needs: true } : { words: cw.openOf(pieces.all.filter((c) => c.state !== 'done').length), needs: false } };
    if (page.key === 'conversation') {
      if (!marks) return { ...at, fact: null };
      const { mentions, waiting } = marks;
      const said = mentions.count ? talk.lineOf('mentions', mentions.count) : waiting ? talk.lineOf(runsProject(projectRole) ? 'waits' : 'yours', waiting) : null;
      return { ...at, fact: { words: said ?? talk.nothing, needs: !!said } };
    }
    if (page.key === 'decisions' && decisions) {
      const c = decisionCounts(decisions.decisions, decisions.today);
      const line = w.decisionsOf({ lookBack: c.toLookBack, open: c.toMake, decides: decisions.canDecide, withSponsor: c.withSponsor, sponsor: sponsorAsked(decisions.decisions) });
      const waiting = decisions.decisions.filter((d) => groupOf(d) !== 'decided');
      const fact = { words: logHeadline({ locale, today: decisions.today }, waiting).lines.join(' '), needs: waiting.length > 0 };
      return { ...at, line, fact, holds: { is: 'decisions', ...decisionDays(decisions.decisions.map((d) => ({ ...d, question: questionOf(locale, d), chosen: d.chosen && optionLabel(locale, d.chosen) })), decisions.today, decisions.canDecide) } };
    }
    if (page.key === 'notHeard' && silences.length) return { ...at, holds: { is: 'heard', lines: silences.map(({ line: l }) => ({ key: l.key, name: l.kind === 'party' && l.party ? l.party.name : l.name, last: l.lastWordOn })) } };
    return at;
  };
}
