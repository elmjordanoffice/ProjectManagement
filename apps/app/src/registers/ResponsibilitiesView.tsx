/**
 * Plan → Team and roles → Responsibilities, the responsibility matrix (docs/spaces-and-registers.md
 * sections 3.3, 6.1 and 12): for each deliverable, who does the work (R), the one person who answers
 * for it (A), who is consulted (C) and who is informed (I). It opens on whether every deliverable has
 * one person accountable. A phone lists the deliverables with the accountable and responsible people by
 * name and the others as counts; wider, the grid, people grouped by party, a party switch above it when
 * they do not all fit. Rows with nobody accountable, or with two, come first with the amber edge and
 * their words. The managers tap a cell to give its letter; everyone else reads it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { RACI, type RaciLetter } from '@almodeer/domain';
import { interpolate, matrixSentence } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { ErrorState, Group, GroupRow, PageSkeleton, Press, RadioGroup, Segmented, Sheet, Button, Text, useToast } from '../ui';
import { matrixGaps, matrixRows, type MatrixRow } from './compute';
import { useDeliverables, useLetters, useRefreshRegisters, useRegisterReach } from './data';
import { ExportSheet } from './ExportSheet';
import { FullTable, type FullColumn } from './FullTable';
import { AnswerCard, DraftSheet, DraftsGroup } from './Page';
import { RegisterGaps } from './GapCheckList';
import { managesRegisters } from './views';
import { personWord } from './words';

export type TeamView = 'team' | 'responsibilities';

/** Team and roles' views: Team for everyone, Responsibilities for the managers and anyone who reads a confirmed letter. */
export function useTeamViews(): { offered: TeamView[]; view: TeamView; choose: (v: TeamView) => void } {
  const params = useLocalSearchParams<{ view?: string }>();
  const router = useRouter();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const reads = managesRegisters(projectRole) || ((projectRole === 'team' || projectRole === 'sponsor') && reach.data?.views.responsibilities === true);
  const offered: TeamView[] = reads ? ['team', 'responsibilities'] : ['team'];
  const view: TeamView = params.view === 'responsibilities' && reads ? 'responsibilities' : 'team';
  return { offered, view, choose: (v) => router.push((v === 'team' ? '/plan/team' : '/plan/team?view=responsibilities') as Href) };
}

/** The views of Team and roles as a segmented control, when there is more than one. */
export function TeamViews() {
  const t = useTheme();
  const { offered, view, choose } = useTeamViews();
  if (offered.length < 2) return null;
  return <Segmented label={t.m.registerPages.viewsLabel} value={view} segments={offered.map((v) => ({ value: v, label: t.m.registerPages.views[v] }))} onChange={choose} views />;
}

interface Column {
  id: string;
  name: string;
  partyId: string;
}

/** The letter picker for one cell: R, A, C, I or none. The managers' alone. */
function LetterPicker({ row, person, current, onClose }: { row: MatrixRow; person: Column; current: RaciLetter | null; onClose: () => void }) {
  const t = useTheme();
  const mx = t.m.registerPages.matrix;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [letter, setLetter] = useState<RaciLetter | 'none'>(current ?? 'none');
  const set = useMutation(
    trpc.matrix.setLetter.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(mx.saved);
        onClose();
      },
      onError: () => toast.error(t.m.registerPages.form.invalid),
    }),
  );
  const subject =
    row.kind === 'deliverable' && row.factId
      ? { kind: 'deliverable' as const, factId: row.factId }
      : row.kind === 'task' && row.taskId
        ? { kind: 'task' as const, taskId: row.taskId }
        : { kind: 'activity' as const, activity: row.subject };
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(mx.pick, { person: person.name, subject: row.subject })}
      width={440}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={t.m.registerPages.form.save}
            variant="primary"
            loading={set.isPending}
            block={phone}
            onPress={() => project && set.mutate({ projectId: project.id, subject, personId: person.id, letter: letter === 'none' ? null : letter })}
          />
        </>
      }
    >
      <RadioGroup
        label={interpolate(mx.pick, { person: person.name, subject: row.subject })}
        value={letter}
        options={[...RACI.map((l) => ({ value: l, label: `${t.m.plans.raci[l].short} · ${t.m.plans.raci[l].name}`, hint: t.m.plans.raci[l].hint })), { value: 'none' as const, label: mx.clear }]}
        onChange={setLetter}
      />
    </Sheet>
  );
}

/** On a phone, a row's people with their letters, each opening the letter picker. */
function RowSheet({ row, columns, onPick, onClose }: { row: MatrixRow; columns: Column[]; onPick: (person: Column) => void; onClose: () => void }) {
  const t = useTheme();
  const mx = t.m.registerPages.matrix;
  return (
    <Sheet open onClose={onClose} title={row.subject} detent="medium">
      <Group label={row.subject}>
        {columns.map((c) => {
          const letter = row.letters.find((l) => l.person.id === c.id)?.letter ?? null;
          return <GroupRow key={c.id} title={c.name} subtitle={letter ? t.m.plans.raci[letter].name : mx.clear} onPress={() => onPick(c)} />;
        })}
      </Group>
    </Sheet>
  );
}

function GapWords({ row }: { row: MatrixRow }) {
  const t = useTheme();
  if (!row.gap) return null;
  return (
    <Text variant="caption" weight="600">
      {row.gap === 'none' ? t.m.registerPages.matrix.noAccountable : t.m.registerPages.matrix.twoAccountable}
    </Text>
  );
}

/** The phone's drawing: a list by deliverable, the rows with a gap first; a manager opens a row to give its letters. */
function MatrixList({ rows, onOpen }: { rows: MatrixRow[]; onOpen?: (row: MatrixRow) => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const mx = t.m.registerPages.matrix;
  const join = (names: string[]) => names.join(t.locale === 'ar' ? '، ' : ', ');
  return (
    <View role="list" style={{ gap: space[2] }}>
      {rows.map((r) => {
        const of = (l: RaciLetter) => r.letters.filter((x) => x.letter === l);
        const a = of('A').map((x) => personWord(w, x.person));
        const resp = of('R').map((x) => personWord(w, x.person));
        const lines = [
          a.length ? `${t.m.plans.raci.A.name}: ${join(a)}` : null,
          resp.length ? `${t.m.plans.raci.R.name}: ${join(resp)}` : null,
          interpolate(mx.consulted, { count: of('C').length }),
          interpolate(mx.informed, { count: of('I').length }),
        ].filter(Boolean);
        const said = [r.subject, r.gap ? (r.gap === 'none' ? mx.noAccountable : mx.twoAccountable) : null, ...lines].filter(Boolean).join('. ');
        return (
          <Press
            key={r.key}
            role={onOpen ? 'button' : undefined}
            aria-label={said}
            accessible
            disabled={!onOpen}
            onPress={() => onOpen?.(r)}
            style={({ hovered }) => ({
              padding: space[3],
              gap: 2,
              minHeight: 44,
              borderRadius: radius.s,
              backgroundColor: hovered ? t.c.glassHover : t.c.fill,
              borderWidth: r.gap ? 2 : 0,
              borderColor: t.c.amber,
            })}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2] }}>
              <Text variant="footnote" weight="600" autoDirection style={{ flex: 1 }}>
                {r.subject}
              </Text>
              <GapWords row={r} />
            </View>
            {lines.map((l) => (
              <Text key={l} variant="footnote" tone="mutedOnFill" autoDirection>
                {l}
              </Text>
            ))}
          </Press>
        );
      })}
    </View>
  );
}

/** The grid: deliverables as rows, one party's people as columns; the accountable cell is outlined as well as lettered. */
function MatrixGrid({ rows, columns, manages, onCell }: { rows: MatrixRow[]; columns: Column[]; manages: boolean; onCell: (row: MatrixRow, person: Column) => void }) {
  const t = useTheme();
  const mx = t.m.registerPages.matrix;
  const cell = t.touch ? 44 : 36;
  const colWidth = 76;
  const short = (name: string) => {
    const [first, ...rest] = name.split(/\s+/);
    return rest.length ? `${first} ${rest[rest.length - 1]![0]}.` : (first ?? name);
  };
  return (
    <View role="table" aria-label={t.m.registerPages.names.responsibilities}>
      <View role="row" style={{ flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: t.c.line, paddingBottom: space[1] }}>
        <View role="columnheader" style={{ flex: 1, minWidth: 160 }}>
          <Text variant="caption" weight="600" tone="muted">
            {t.m.registerPages.columns.row}
          </Text>
        </View>
        {columns.map((c) => (
          <View key={c.id} role="columnheader" aria-label={c.name} style={{ width: colWidth, alignItems: 'center' }}>
            <Text variant="caption" weight="600" tone="muted" align="center" numberOfLines={2} autoDirection>
              {short(c.name)}
            </Text>
          </View>
        ))}
        <View style={{ width: 120 }} />
      </View>
      {rows.map((r) => (
        <View
          key={r.key}
          role="row"
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: cell + 4, borderBottomWidth: 1, borderBottomColor: t.c.line, borderStartWidth: r.gap ? 3 : 0, borderStartColor: t.c.amber, paddingStart: r.gap ? space[2] : 0 }}
        >
          <View role="rowheader" style={{ flex: 1, minWidth: 160, paddingVertical: space[1] }}>
            <Text variant="footnote" weight="500" autoDirection numberOfLines={2}>
              {r.subject}
            </Text>
          </View>
          {columns.map((c) => {
            const letter = r.letters.find((l) => l.person.id === c.id)?.letter ?? null;
            const name = letter ? interpolate(mx.cell, { subject: r.subject, person: c.name, letter: t.m.plans.raci[letter].name }) : interpolate(mx.cellEmpty, { subject: r.subject, person: c.name });
            return (
              <View key={c.id} role="cell" style={{ width: colWidth, alignItems: 'center' }}>
                <Press
                  role="button"
                  aria-label={name}
                  disabled={!manages}
                  onPress={() => onCell(r, c)}
                  style={({ hovered }) => ({
                    width: cell,
                    height: cell,
                    borderRadius: 6,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: hovered && manages ? t.c.glassHover : t.c.fill,
                    borderWidth: letter === 'A' ? 1.5 : 0,
                    borderColor: t.c.ink,
                  })}
                >
                  <Text variant="footnote" weight="600">
                    {letter ? t.m.plans.raci[letter].short : ''}
                  </Text>
                </Press>
              </View>
            );
          })}
          <View style={{ width: 120, paddingStart: space[2] }}>
            <GapWords row={r} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ResponsibilitiesView() {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const { projectRole } = useSession();
  const manages = managesRegisters(projectRole);
  const letters = useLetters();
  const deliverables = useDeliverables();
  const people = usePeople();
  const [party, setParty] = useState<string | null>(null);
  const [picking, setPicking] = useState<{ row: MatrixRow; person: Column } | null>(null);
  const [rowOpen, setRowOpen] = useState<MatrixRow | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  if (letters.isPending || (manages && deliverables.isPending)) return <PageSkeleton rows={3} />;
  if (!letters.data) return <ErrorState message={p.loadError} onRetry={() => void letters.refetch()} />;
  const confirmed = letters.data.letters;
  const onProject = new Set(confirmed.filter((l) => l.person.onProject).map((l) => l.person.id));
  for (const x of people.data?.parties ?? []) for (const pe of x.people) onProject.add(pe.id);
  const rows = matrixRows(manages ? (deliverables.data?.deliverables ?? []) : null, confirmed, onProject);
  const deliverableRows = rows.filter((r) => r.kind === 'deliverable');
  const sentence = matrixSentence(w, { deliverables: deliverableRows.length, gaps: matrixGaps(rows) });
  const parties = (people.data?.parties ?? []).filter((x) => x.people.length > 0);
  const chosen = party ?? parties[0]?.id ?? null;
  const allColumns: Column[] = parties.flatMap((x) => x.people.map((pe) => ({ id: pe.id, name: pe.name, partyId: x.id })));
  // The whole grid when every person fits; otherwise one party at a time, with the switch above it.
  const fits = t.layout === 'desktop' && allColumns.length <= 9;
  const columns = fits ? allColumns : allColumns.filter((c) => c.partyId === chosen);
  const drafts = letters.data.drafts.map((l) => ({ id: l.id, version: l.version, title: `${l.subject} · ${l.person.name}`, subtitle: t.m.plans.raci[l.letter].name, byDeputy: l.origin === 'deputy' }));
  const names = (r: MatrixRow, l: RaciLetter) => r.letters.filter((x) => x.letter === l).map((x) => personWord(w, x.person)).join(t.locale === 'ar' ? '، ' : ', ');
  const tableColumns: FullColumn<MatrixRow>[] = [
    { key: 'row', label: p.columns.row, text: (r) => r.subject },
    { key: 'a', label: p.columns.accountable, text: (r) => names(r, 'A') },
    { key: 'r', label: p.columns.responsible, text: (r) => names(r, 'R') },
    { key: 'c', label: p.columns.consulted, text: (r) => names(r, 'C') },
    { key: 'i', label: p.columns.informed, text: (r) => names(r, 'I') },
  ];
  return (
    <>
      <AnswerCard sentence={sentence} note={p.matrix.key} onTable={rows.length ? () => setTable(true) : undefined} onExport={rows.length ? () => setExporting(true) : undefined} testID="register-answer">
        {rows.length === 0 ? null : t.layout === 'phone' ? (
          <MatrixList rows={rows} onOpen={manages ? setRowOpen : undefined} />
        ) : (
          <View style={{ gap: space[3] }}>
            {!fits && parties.length > 1 ? <Segmented label={p.matrix.party} value={chosen ?? ''} segments={parties.map((x) => ({ value: x.id, label: x.name }))} onChange={setParty} /> : null}
            <MatrixGrid rows={rows} columns={columns} manages={manages} onCell={(row, person) => setPicking({ row, person })} />
          </View>
        )}
      </AnswerCard>
      {rowOpen ? <RowSheet row={rowOpen} columns={allColumns} onPick={(person) => (setPicking({ row: rowOpen, person }), setRowOpen(null))} onClose={() => setRowOpen(null)} /> : null}
      {manages ? <RegisterGaps register="responsibilities" /> : null}
      {manages ? <DraftsGroup table="raci_assignment" drafts={drafts} onOpen={setDraft} /> : null}
      {draft && drafts.find((x) => x.id === draft) ? <DraftSheet table="raci_assignment" row={drafts.find((x) => x.id === draft)!} onClose={() => setDraft(null)} /> : null}
      {picking ? (
        <LetterPicker row={picking.row} person={picking.person} current={picking.row.letters.find((l) => l.person.id === picking.person.id)?.letter ?? null} onClose={() => setPicking(null)} />
      ) : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.responsibilities })} columns={tableColumns} rows={rows} rowKey={(r) => r.key} />
      <ExportSheet open={exporting} register="responsibilities" onClose={() => setExporting(false)} />
    </>
  );
}
