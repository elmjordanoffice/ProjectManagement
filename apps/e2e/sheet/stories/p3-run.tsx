import { useState } from 'react';
import { commitmentPageWords, runWords } from '@almodeer/i18n';
import type { Asks } from '@/commitments/page/asks';
import { piecesOf, type Piece, type Pieces } from '@/commitments/page/view';
import { Act, Brief, Loading, NotLoaded, useLook, Words } from '@/kit';
import { RunView, type RunPage } from '@/run/RunView';
import { contractDays, leadOf, startedCounts } from '@/run/view';
import { useSay, type Stories } from '../story';
import { inFrame } from './p3Frame';
import { commitmentsOf, planOf, TODAY, type PlanAs } from './p3Records';

/** Run's home, as each person who reads it finds it. The records are the demo project's. */

const LONG = 'Write the solution design document with the interface specification of the national appointments exchange and the data dictionary of the hospital information system';
const calendar = { isWorkday: (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() < 5 };

interface At extends PlanAs {
  reader?: PlanAs['reader'];
  manages?: boolean;
  dated?: boolean;
  asked?: readonly string[];
  /** How many of the soonest nobody has said anything of. */
  unheard?: number;
  moved?: boolean;
  change?: (all: readonly Piece[]) => Piece[];
}

const read = (pieces: Pieces, all: Piece[]): Pieces => ({ ...pieces, all, byId: new Map(all.map((c) => [c.id, c])) });

function Run({ manages = true, dated = false, asked = [], unheard = 0, moved = false, change, ...as }: At) {
  const { locale, m } = useLook();
  const w = runWords(locale, TODAY);
  const cw = commitmentPageWords(locale, TODAY);
  const data = commitmentsOf(as);
  const plan = planOf(as);
  const whole = piecesOf(data, plan, { manages, dated });
  const pieces = change ? read(whole, change(whole.all)) : whole;
  const [askedOn, setAsked] = useState<ReadonlyMap<string, string>>(new Map(asked.map((id) => [id, TODAY])));
  const asks: Asks | null = manages ? { askedOn, waiting: [], failed: null, ask: (ids) => setAsked(new Map([...askedOn, ...ids.map((id) => [id, TODAY] as const)])) } : null;
  const open = pieces.all.filter((c) => c.state === 'open').slice(0, unheard);
  const pages: RunPage[] = [
    { key: 'tasks', name: m.nav.tasks, line: w.startedBy(startedCounts(data.commitments, pieces)), href: '/run/tasks' },
    { key: 'runDecisions', name: m.money.nav.decisions, line: w.decisionsOf({ lookBack: 1, open: 0, decides: true, withSponsor: 2, sponsor: { name: 'Omar Saleh', me: dated } }), href: '/run/decisions' },
    { key: 'notHeard', name: m.notHeard.title, line: w.notHeard([{ name: 'Qamar Health Cluster', last: '2027-02-17' }, { name: 'Build secure messaging', last: null }]), href: '/run/not-heard' },
  ];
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
      onOpen={() => undefined}
      calendar={calendar}
      contract={contractDays(plan)}
      pages={manages ? pages : pages.slice(0, 2)}
      end={
        moved ? (
          <Act small onPress={() => undefined}>
            {w.movedSince(2, '2027-03-05')}
          </Act>
        ) : (
          <Words as="note" tone="mute">
            {w.updatedAt(new Date())}
          </Words>
        )
      }
    />
  );
}

function Bare({ kind }: { kind: 'loading' | 'failed' }) {
  const { m } = useLook();
  const say = useSay();
  return <Brief name={m.nav.spaces.run} top={kind === 'loading' ? <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 340 }, { kind: 'button' }]} /> : <NotLoaded error={new Error(say('no answer', 'لا رد'))} onRetry={() => undefined} />} />;
}

const here = { space: 'run' } as const;
const at = (as: At = {}, reader: 'manager' | 'team' | 'sponsor' = 'manager') => inFrame({ here, reader }, <Run {...as} />);
const later = (all: readonly Piece[]) => all.filter((c) => c.due > TODAY).map((c): Piece => ({ ...c, state: 'open', group: 'open', doneOn: null }));
/** A project of four hundred commitments, forty of them late. */
const many = (all: readonly Piece[]) =>
  Array.from({ length: 14 }, (_, n) => all.map((c): Piece => ({ ...c, id: `${c.id}.${n}`, row: c.row + n * 40, downstream: c.downstream + n, ...(n === 3 && c.state === 'late' ? { due: '2026-11-20', lateBy: 110 } : {}) }))).flat();

const stories: Stories = {
  late: at(),
  asked: at({ asked: ['7', '8'] }),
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
  long: at({ long: LONG }),
  many: at({ change: many }),
  loading: inFrame({ here }, <Bare kind="loading" />),
  failed: inFrame({ here }, <Bare kind="failed" />),
};

export default stories;
