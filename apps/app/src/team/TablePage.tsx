import { useMemo, useState, type ReactNode } from 'react';
import { estimateTextWidth } from '@almodeer/charts/geometry';
import { RACI, type RaciLetter } from '@almodeer/domain';
import { formatNumber, interpolate, isolateName, type TeamOwed, type TeamPageWords } from '@almodeer/i18n';
import { Bits } from '../health/Bits';
import { BackTo, FullTable, Lines, Loading, Menu, NotLoaded, Nothing, NotShared, Tool, useInFrame, useLook, Words, Workbench } from '../kit';
import type { Column } from '../kit/parts/contract';
import { ExportOf } from '../registers/log/ExportOf';
import { useTableSaid } from '../registers/useTableSaid';
import { useShut } from '../state/goOn';
import { DotsThreeIcon } from '../ui/icons';
import { DutyPanel } from './DutyPanel';
import { useDuties, type DutiesRead } from './Duties';
import { useDutiesOffered } from './PeopleViews';
import { useGiving } from './useGiving';
import { useLetters } from './useLetters';
import { useTeam, useTeamWords, type TeamRead } from './useTeam';
import { inOrder, stillOn, type Duty } from './view';

const PAGE = '/plan/team?view=responsibilities';
/** What a column keeps free beside its words, and a little for a word that comes out wider than reckoned. */
const FREE = 28;
/** A letter's column holds a name of two words, one under the other, and is no wider than the longest of them all, so that everyone is on the page where there is room. */
const letterWide = (names: readonly string[]) => Math.max(60, ...names.flatMap((name) => name.split(/\s+/)).map((word) => Math.ceil(estimateTextWidth(word, 13)) + FREE));
/** The days on one line. */
const dueWide = (days: readonly string[]) => Math.max(...days.map((day) => Math.ceil(estimateTextWidth(day, 14)) + FREE));
/** Where a row is read down and not across, whoever answers for it comes first. */
const AS_READ: readonly RaciLetter[] = ['A', 'R', 'C', 'I'];

/** Who does what, a piece of work a row and a person a column: for reading across, and for taking it out as a file. */
export default function TablePage() {
  const { read, error, retry } = useTeam();
  const { offered, waits, failed } = useDutiesOffered();
  if (!read || waits || failed) return <Framed>{error ? <NotLoaded error={error} onRetry={retry} /> : failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}</Framed>;
  if (!offered) return <NotTheirs />;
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
    return <Lines of={[due ? <Bits key="due" of={w.owedOf(due).line} /> : null, ...(said.length ? said : [w.duties.nobody])]} />;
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
            beyond={w.morePeopleOf}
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

/** The day it is owed on, and in red under it how long ago that was. */
function Owed({ of, w }: { of: TeamOwed | null; w: TeamPageWords }) {
  const said = of && w.owedOf(of);
  if (!said) return null;
  return (
    <>
      <Words as="note">{said.day}</Words>
      {said.late ? (
        <Words as="note" weight="600" tone="lateInk">
          {said.late}
        </Words>
      ) : null}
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
    const dues = of.duties.flatMap((d) => {
      const due = of.dueOf(d);
      return due ? [w.owedOf(due)] : [];
    });
    const letter = letterWide(people.map((p) => p.name));
    return [
      { id: 'work', title: w.duties.deliverable, width: 'rest', cell: (d) => d.name, sort: (d) => d.name },
      ...(dues.length ? ([{ id: 'due', title: w.duties.dueColumn, width: dueWide([w.duties.dueColumn, ...dues.flatMap(({ day, late }) => [day, late ?? ''])]), cell: (d) => <Owed of={of.dueOf(d)} w={w} /> }] satisfies Column<Duty>[]) : []),
      ...people.map(
        ({ id, name }): Column<Duty> => ({
          id,
          title: name,
          width: letter,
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
            const part = letterOf(d, id);
            return part ? (
              <Words as="note" weight={part === 'A' ? '600' : undefined} aria-label={w.letterOf(part)}>
                {part}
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
