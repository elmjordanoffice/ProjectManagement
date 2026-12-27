import { useMemo, useState, type ReactNode } from 'react';
import { RACI, type RaciLetter } from '@almodeer/domain';
import { formatNumber, interpolate, isolateName, type TeamPageWords } from '@almodeer/i18n';
import { BackTo, Facts, FullTable, Lines, Loading, Menu, NotLoaded, Nothing, NotShared, Tool, useInFrame, useLook, Words, Workbench } from '../kit';
import type { Column } from '../kit/parts/contract';
import { ExportOf } from '../registers/log/ExportOf';
import { useTableSaid } from '../registers/useTableSaid';
import { useShut } from '../state/goOn';
import { DotsThreeIcon } from '../ui/icons';
import { DutyPanel } from './DutyPanel';
import { Late, useDuties, type DutiesRead } from './Duties';
import { useTeamViews } from './TeamPage';
import { useGiving } from './useGiving';
import { useLetters } from './useLetters';
import { useTeam, useTeamWords, type TeamRead } from './useTeam';
import { inOrder, stillOn, type Duty } from './view';

const PAGE = '/plan/team?view=responsibilities';
/** A letter's column holds a name of two words, one under the other. */
const LETTER = 92;
/** Where a row is read down and not across, whoever answers for it comes first. */
const AS_READ: readonly RaciLetter[] = ['A', 'R', 'C', 'I'];

/** Who does what, a piece of work a row and a person a column: for reading across, and for taking it out as a file. */
export default function TablePage() {
  const { read, error, retry } = useTeam();
  const { offered, waits, failed } = useTeamViews();
  if (!read || waits || failed) return <Framed>{error ? <NotLoaded error={error} onRetry={retry} /> : failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}</Framed>;
  if (offered.length < 2) return <NotTheirs />;
  return <Lettered read={read} />;
}

function NotTheirs() {
  const { m } = useLook();
  return (
    <Framed>
      <NotShared back={{ words: m.team.title, href: '/plan/team' }} />
    </Framed>
  );
}

function Framed({ count, onExport, foot, children }: { count?: string; onExport?: () => void; foot?: ReactNode; children: ReactNode }) {
  const { m } = useLook();
  const w = useTeamWords('');
  const back = { words: m.team.title, href: PAGE };
  const name = w.views.duties;
  useInFrame({ name, back });
  return (
    <Workbench
      name={name}
      {...(count ? { count } : null)}
      back={<BackTo {...back} />}
      end={onExport ? <Menu label={w.views.more} groups={[[{ words: w.duties.export, onPress: onExport }]]} button={(way) => <Tool icon={DotsThreeIcon} label={w.views.more} {...way} />} /> : null}
      foot={foot}
      flow={!count}
    >
      {children}
    </Workbench>
  );
}

function Lettered({ read }: { read: TeamRead }) {
  const { of, error, retry } = useDuties(read);
  if (of) return <Shown read={read} of={of} />;
  return <Framed>{error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}</Framed>;
}

function Shown({ read, of }: { read: TeamRead; of: DutiesRead }) {
  const { locale, m } = useLook();
  const w = useTeamWords(read.today);
  const columns = useColumns(read, of, w, useLetters(w));
  const { said, hold } = useTableSaid();
  const { giving, save } = useGiving(w);
  const [exporting, setExporting] = useState(false);
  const [openKey, setOpen] = useState<string | null>(null);
  const open = openKey ? (of.duties.find((d) => d.key === openKey) ?? null) : null;
  const close = useShut(openKey, setOpen);
  const n = of.duties.length;
  const parts = (duty: Duty) => {
    const said = AS_READ.filter((l) => duty.parts[l].length).map((l) => interpolate('{part}: {who}', { part: w.partOf(l), who: duty.parts[l].map((p) => isolateName(locale, p.name)).join(locale === 'ar' ? '، ' : ', ') }));
    const due = of.dueOf(duty);
    return <Lines of={[due ? <Facts key="due" of={[interpolate(w.duties.due, { date: due }), of.lateOf(duty) ? <Late key="late" days={of.lateOf(duty)} /> : null]} /> : null, ...(said.length ? said : [w.duties.nobody])]} />;
  };
  return (
    <>
      <Framed foot={said} {...(n ? { count: formatNumber(locale, n), onExport: () => setExporting(true) } : null)}>
        {n ? (
          <FullTable
            hold={hold}
            label={w.views.duties}
            columns={columns}
            rows={of.duties}
            idOf={(d) => d.key}
            entry={(d) => ({ note: parts(d) })}
            chosen={openKey}
            {...(of.edits ? { onOpen: (d: Duty) => (giving.reset(), setOpen(d.key)), opens: (d: Duty) => !!d.subject } : null)}
            foot={
              <Words as="note" tone="mute">
                {w.duties.legend}
              </Words>
            }
          />
        ) : (
          <Nothing words={w.duties.none} />
        )}
      </Framed>
      {open ? <DutyPanel key={open.key} of={open} due={of.dueOf(open)} parties={read.parties} me={read.me} w={w} saving={giving.isPending} error={giving.error} onSave={(next) => save(open, next, close)} onClose={close} /> : null}
      <ExportOf open={exporting} register="responsibilities" name={m.registerPages.names.responsibilities} onClose={() => setExporting(false)} />
    </>
  );
}

/** What the work is and when it is due, then everyone on the project in the page's own order, then whoever has left and still holds a part. */
function useColumns(read: TeamRead, of: DutiesRead, w: TeamPageWords, { partsOf, give }: ReturnType<typeof useLetters>): Column<Duty>[] {
  return useMemo(() => {
    const here = read.parties.flatMap((party) => inOrder(stillOn(party)));
    const held = new Map(of.duties.flatMap((d) => RACI.flatMap((l) => d.parts[l].map((p) => [p.id, p.name] as const))));
    const people = [...here.map(({ id, name }) => ({ id, name })), ...[...held].filter(([id]) => !here.some((p) => p.id === id)).map(([id, name]) => ({ id, name }))];
    const letterOf = (d: Duty, id: string): RaciLetter | null => RACI.find((l) => partsOf(d)[l].includes(id)) ?? null;
    const dues = of.duties.some((d) => of.dueOf(d));
    return [
      { id: 'work', title: w.duties.deliverable, width: 'rest', cell: (d) => d.name, sort: (d) => d.name },
      ...(dues ? ([{ id: 'due', title: w.duties.dueColumn, width: 128, cell: (d) => (of.lateOf(d) ? <Lines of={[of.dueOf(d), <Late key="late" days={of.lateOf(d)} />]} /> : (of.dueOf(d) ?? '')) }] satisfies Column<Duty>[]) : []),
      ...people.map(
        ({ id, name }): Column<Duty> => ({
          id,
          title: name,
          width: LETTER,
          ...(of.edits
            ? {
                change: (d: Duty) => {
                  const now = letterOf(d, id);
                  const left = !here.some((p) => p.id === id);
                  // Whoever has left can only be let go.
                  if (!d.subject || (left && !now)) return null;
                  const ways = RACI.filter((l) => !left || l === now).map((l) => ({ id: l as string, words: w.partOf(l), on: l === now, key: l.toLowerCase() }));
                  return { as: 'one' as const, said: now ? w.letterOf(now) : '', ways: [...ways, { id: null, words: w.duties.noPart, on: !now, key: 'Delete' }], onGive: (letter: string | null) => give(d, id, letter as RaciLetter | null) };
                },
              }
            : null),
          cell: (d) => {
            const letter = letterOf(d, id);
            return letter ? (
              <Words as="note" weight={letter === 'A' ? '600' : undefined} aria-label={w.letterOf(letter)}>
                {letter}
              </Words>
            ) : (
              ''
            );
          },
        }),
      ),
    ];
  }, [read.parties, of, w, partsOf, give]);
}
