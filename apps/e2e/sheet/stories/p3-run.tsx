import { commitmentPageWords, headlines, runWords, todayTalkWords } from '@almodeer/i18n';
import { piecesOf, type Piece, type Pieces } from '@/commitments/page/view';
import { Loading, NotLoaded, PageHead, Tile, TilePage, useLook, useTilesInFrame } from '@/kit';
import { RunView, type RunPage } from '@/run/RunView';
import { contractDays, leadOf, startedCounts, type DecisionDay } from '@/run/view';
import { useSay, type Stories } from '../story';
import { useAsksOf } from './p3Asks';
import { runHome } from './p3CommitmentsPage';
import { inFrame } from './p3Frame';
import { commitmentsOf, planOf, TODAY, type PlanAs } from './p3Records';

/** Run's home, as each person who reads it finds it. The records are the demo project's. */

const LONG = 'Write the solution design document with the interface specification of the national appointments exchange and the data dictionary of the hospital information system';

interface At extends PlanAs {
  reader?: PlanAs['reader'];
  manages?: boolean;
  dated?: boolean;
  asked?: readonly string[];
  /** Asked by a letter. */
  wrote?: readonly string[];
  /** How many of the soonest nobody has said anything of. */
  unheard?: number;
  moved?: boolean;
  /** The project runs in sprints. */
  sprint?: boolean;
  change?: (all: readonly Piece[]) => Piece[];
}

const read = (pieces: Pieces, all: Piece[]): Pieces => ({ ...pieces, all, byId: new Map(all.map((c) => [c.id, c])) });

function Run({ manages = true, dated = false, asked = [], wrote = [], unheard = 0, moved = false, sprint = false, change, ...as }: At) {
  const { locale, m } = useLook();
  const w = runWords(locale, TODAY);
  const cw = commitmentPageWords(locale, TODAY);
  const data = commitmentsOf(as);
  const plan = planOf(as);
  const whole = piecesOf(data, plan, { manages, dated });
  const pieces = change ? read(whole, change(whole.all)) : whole;
  const asks = useAsksOf(manages, asked, wrote);
  const open = pieces.all.filter((c) => c.state === 'open').slice(0, unheard);
  const omar = { name: 'Omar Saleh', me: dated };
  const days: DecisionDay[] = [
    ...(manages ? [{ id: 'workshop', on: TODAY, name: 'One review workshop with the client', is: 'lookBack', of: null, late: false } as const] : []),
    { id: 'developer', on: '2027-03-15', name: 'Add a second developer for eight weeks', is: 'asked', of: omar, late: false },
    { id: 'interface', on: '2027-03-24', name: 'Ask Qamar for the interface specification', is: 'asked', of: omar, late: false },
  ];
  const lines = [{ key: 'qamar', name: 'Qamar Health Cluster', last: '2027-02-17' }, { key: 'messaging', name: 'Build secure messaging', last: null }];
  const counts = startedCounts(plan, data.commitments, pieces);
  const quiet = (words: string) => ({ words, needs: false });
  const pages: RunPage[] = [
    ...(sprint ? [{ key: 'sprint', name: m.agile.pages.sprint, line: m.agile.sprint.question, fact: quiet(m.agile.sprint.question), href: '/run/sprint' }] : []),
    { key: 'tasks', name: m.nav.tasks, line: null, fact: quiet(w.startedLine(w.startedParts(counts).count)), href: '/run/tasks', holds: { is: 'tasks', counts } },
    { key: 'commitments', name: m.nav.commitments, line: m.nav.pageLines.commitments, fact: manages ? { words: w.heardCount(lines.length), needs: true } : quiet(cw.openOf(pieces.all.filter((c) => c.state !== 'done').length)), href: '/run/commitments' },
    { key: 'conversation', name: m.conversation.title, line: m.conversation.pageLine, fact: manages ? { words: todayTalkWords(locale, TODAY).lineOf('waits', 3), needs: true } : quiet(todayTalkWords(locale, TODAY).nothing), href: '/run/conversation' },
    { key: 'decisions', name: m.money.nav.decisions, line: w.decisionsOf({ lookBack: 1, open: 0, decides: manages, withSponsor: 2, sponsor: omar }), fact: { words: headlines.decisions.due({ locale, today: TODAY }, { n: 2, by: '2027-03-24' }).lines.join(' '), needs: true }, href: '/run/decisions', holds: { is: 'decisions', days, asks: manages || dated } },
  ];
  // The sponsor has no tasks and no team channel, and the managers alone hear of who has said nothing: a view of Commitments, with a tile of its own.
  const offered = pages.filter(({ key }) => !dated || key === 'commitments' || key === 'decisions');
  const silences: RunPage[] = manages ? [{ key: 'notHeard', name: m.notHeard.title, line: m.notHeard.question, fact: null, href: '/run/not-heard', holds: { is: 'heard', lines } }] : [];
  useTilesInFrame({ name: m.nav.spaces.run });
  return (
    <RunView
      w={w}
      cw={cw}
      pieces={pieces}
      lead={leadOf(pieces, unheard)}
      unheard={open}
      asks={asks}
      sayFor={(c) => (c.state === 'late' && c.group === 'own' ? (c.owners.find((p) => p.id === data.myPersonId || (manages && !p.account))?.id ?? null) : null)}
      onSay={() => undefined}
      onWrite={() => undefined}
      onOpen={() => undefined}
      contract={contractDays(plan)}
      lines={offered}
      pages={[...offered.filter(({ key }) => key !== 'commitments'), ...silences]}
      updated={w.updatedAt(new Date())}
      moved={moved ? { words: w.movedSince(2, '2027-03-05'), onPress: () => undefined } : null}
    />
  );
}

function Bare({ kind }: { kind: 'loading' | 'failed' }) {
  const { m } = useLook();
  const say = useSay();
  useTilesInFrame({ name: m.nav.spaces.run });
  return (
    <TilePage head={<PageHead title={m.nav.spaces.run} />}>
      <Tile size="full">{kind === 'loading' ? <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 340 }, { kind: 'button' }]} /> : <NotLoaded error={new Error(say('no answer', 'لا رد'))} onRetry={() => undefined} />}</Tile>
    </TilePage>
  );
}

const here = { space: 'run' } as const;
const at = (as: At = {}, reader: 'manager' | 'team' | 'sponsor' = 'manager') => inFrame({ here, reader }, <Run {...as} />);
const later = (all: readonly Piece[]) => all.filter((c) => c.due > TODAY).map((c): Piece => ({ ...c, state: 'open', group: 'open', doneOn: null }));
/** A project of four hundred commitments, forty of them late. */
const many = (all: readonly Piece[]) =>
  Array.from({ length: 14 }, (_, n) => all.map((c): Piece => ({ ...c, id: `${c.id}.${n}`, row: c.row + n * 40, downstream: c.downstream + n, ...(n === 3 && c.state === 'late' ? { due: '2026-11-20', lateBy: 110 } : {}) }))).flat();

const WRITE = /^(Write to Dana|رسالة إلى Dana)$/;

const stories: Stories = {
  late: at(),
  asked: at({ asked: ['7'], wrote: ['8'] }),
  away: at({ change: (all) => all.map((c) => ({ ...c, owners: c.owners.map((p) => ({ ...p, account: false })) })) }),
  moved: at({ moved: true }),
  member: at({ reader: 'yousef', manages: false }, 'team'),
  other: at({ reader: 'tariq', manages: false }, 'team'),
  sponsor: at({ reader: 'omar', manages: false, dated: true }, 'sponsor'),
  clear: at({ calm: true, change: (all) => all.map((c) => (c.doneOn ? { ...c, doneOn: '2027-02-20' } : c)) }),
  kept: at({ calm: true, change: (all) => all.map((c) => (['9', '10', '12'].includes(c.id) ? { ...c, doneOn: '2027-03-08' } : c)) }),
  delivered: at({ delivered: true }),
  unheard: at({ calm: true, unheard: 2 }),
  first: at({ change: later }),
  none: at({ change: () => [] }),
  finished: at({ finished: true }),
  sprint: at({ sprint: true }),
  long: at({ long: LONG }),
  many: at({ change: many }),
  /** The page of the app itself: Yousef is asked with one press, and Dana, who has no account, by a letter. */
  home: runHome(),
  write: runHome({ press: [WRITE] }),
  /** Nobody can be reached, so the other stands under the letter to the first. */
  writeOthers: runHome({ outside: ['yousef'], press: [WRITE] }),
  loading: inFrame({ here }, <Bare kind="loading" />),
  failed: inFrame({ here }, <Bare kind="failed" />),
};

export default stories;
