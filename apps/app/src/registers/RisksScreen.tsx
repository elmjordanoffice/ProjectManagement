/**
 * Plan → Risks and issues (docs/spaces-and-registers.md sections 3.3, 6.2, 6.4 and 12): two views,
 * Risks, the risk register, and the RAID log, whose filters are the issue, assumption and dependency
 * logs. Each opens on its sentence and its visual: the risk map, with the one fixed rule said in words
 * under it, for the risks; one bar per kind, needing attention and the rest, for the RAID log and the
 * issue and dependency logs; the verify-by dates on a date line for the assumption log. Then the plain
 * list with what needs attention first, the full table and the export one tap away, and, for the
 * managers, the drafts to confirm and the changes proposed. An entry opens as a sheet from `?entry=`.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { Role } from '@almodeer/charts';
import { entryNeedsAttention, IMPACT_WORDS, LIKELIHOOD_WORDS, logCounts, RAID_KINDS, type RaidKind, type RegisterKind } from '@almodeer/domain';
import { detailLine, emptyLogSentence, formatDate, interpolate, logSentence, raidSentence, risksSentence } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useQuery } from '@tanstack/react-query';
import type { DatesView } from '../living/data';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, PageSkeleton, Text } from '../ui';
import { PlusIcon } from '../ui/icons';
import { DateLine, PartsBars, RiskMap, type DateLineMark, type PartsBarsRow } from '../visuals';
import { linksOf, mapRisks, raidInOrder, raidParts, risksInOrder } from './compute';
import { useClauses, useEntries, useLinks, useProposals, useRegisterReach, type Entry } from './data';
import { EntryForm } from './EntryForm';
import { EntrySheet } from './EntrySheet';
import { UndatedList } from './Undated';
import { RegisterGaps } from './GapCheckList';
import { ExportSheet, type RegisterExport } from './ExportSheet';
import { FullTable, type FullColumn } from './FullTable';
import { AnswerCard, DraftsGroup, RegisterShell, RowsGroup } from './Page';
import { ProposalsGroup } from './Proposals';
import { filterFrom, filtersOffered, viewFrom, viewHref, viewsOffered, type RaidFilter } from './views';
import { answersFor, dueWord, entryFlag, entryLine, personWord, ratingWord, statusWord, sourcesText } from './words';

const FILTER_KIND: Record<RaidFilter, RaidKind> = { issues: 'issue', assumptions: 'assumption', dependencies: 'dependency' };

type Calendar = DatesView | undefined;

type DutyMark = 'done' | 'not_needed' | 'late';

/**
 * The client's and other parties' obligations on step 3a's calendar, each once, with its next date
 * and its mark, in date order: shown under the dependency log, not copied into it, and marked on the
 * calendar as now. A date passed with no mark is late, in words (section 6.4).
 */
function contractDuties(calendar: Calendar, today: string): { key: string; label: string; on: string | null; mark: DutyMark | null }[] {
  const out: { key: string; label: string; on: string | null; mark: DutyMark | null }[] = [];
  for (const row of Object.values(calendar?.groups ?? {}).flat()) {
    if (row.owedBy !== 'client' && row.owedBy !== 'other') continue;
    if (out.some((x) => x.label === row.label)) continue;
    const on = row.occurrence?.on ?? null;
    const marked = row.occurrence?.mark?.status ?? null;
    out.push({ key: `${row.rule?.id ?? row.fact?.id ?? row.label}`, label: row.label, on, mark: marked ?? (on && on < today ? 'late' : null) });
  }
  return out.sort((a, b) => (a.on ?? '9999').localeCompare(b.on ?? '9999'));
}

export default function RisksScreen() {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; filter?: string; entry?: string }>();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const offered = viewsOffered('risks', projectRole, reach.data?.views ?? null);
  const filters = filtersOffered(projectRole, reach.data?.views ?? null);
  const view = viewFrom('risks', params.view, offered);
  const filter = view === 'raid' ? filterFrom(params.filter, filters) : null;
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  const entries = useEntries(view === 'raid' ? 'raid' : 'risks', view !== null);
  const links = useLinks();
  const clauses = useClauses();
  const proposals = useProposals();
  const trpc = useTRPC();
  const { project } = useSession();
  // The reading's open issues and the other parties' obligations on the contract's calendar, read-only, for the managers (section 6.4).
  const findings = useQuery(trpc.reading.findings.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages && filter === 'issues' }));
  const calendar = useQuery(trpc.dates.view.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages && filter === 'dependencies' }));
  const [cell, setCell] = useState<string[] | null>(null);
  const [part, setPart] = useState<{ kind: RaidKind; part: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  const grid: 3 | 5 = t.layout === 'phone' ? 3 : 5;
  const all = entries.data?.entries ?? [];
  const today = entries.data?.today ?? '';
  const kinds: readonly RaidKind[] = view === 'risks' ? ['risk'] : filter ? [FILTER_KIND[filter]] : RAID_KINDS;
  const shown = all.filter((e) => (kinds as readonly string[]).includes(e.kind));

  if (reach.isLoading) return <PageSkeleton rows={4} />;
  if (!view) return <Redirect href={'/plan' as Href} />;
  if (entries.isPending) return <PageSkeleton rows={4} />;
  if (!entries.data) return <ErrorState message={p.loadError} onRetry={() => void entries.refetch()} detail={entries.error?.message} />;

  const go = (href: string) => router.push(href as Href);
  const open = (id: string) => router.setParams({ entry: id });
  const register: RegisterExport = view === 'risks' ? 'risks' : (filter ?? 'raid');
  const name = p.names[register];
  const addKind: RegisterKind = view === 'risks' ? 'risk' : filter ? FILTER_KIND[filter] : 'risk';

  // The reading's open issues, listed read-only under an issue log the managers read (section 6.4).
  const readingIssues = (findings.data ?? []).filter((x) => x.status === 'open');
  const drafts = (entries.data.drafts ?? []).filter((e) => (kinds as readonly string[]).includes(e.kind));
  // The sentence that states the answer, the visual's title (section 12). Over a log with nothing
  // confirmed it counts what the managers have below it, the drafts and the reading's open issues, so
  // the page never says "no issue" over five of them.
  const sentence =
    view === 'risks'
      ? risksSentence(w, { total: shown.length, attention: shown.filter((e) => e.needsAttention).length })
      : !filter
        ? raidSentence(w, { total: shown.length, attention: shown.filter(entryNeedsAttention).length })
        : shown.length === 0 && manages
          ? emptyLogSentence(w, filter, { drafted: drafts.length, found: filter === 'issues' ? readingIssues.length : 0 })
          : logSentence(w, filter, logCounts(shown, FILTER_KIND[filter], today));

  const rowOf = (e: Entry) => ({ id: e.id, title: e.title, subtitle: entryLine(w, e), flag: entryFlag(w, e, entryNeedsAttention(e)) });

  let visual: React.ReactNode = null;
  let listed: Entry[];
  if (view === 'risks') {
    const { placed, threeLevel } = mapRisks(shown, grid);
    const ordered = risksInOrder(shown);
    listed = cell ? ordered.filter((e) => cell.includes(e.id)) : ordered;
    visual =
      shown.length === 0 ? null : (
        <View style={{ gap: space[3] }}>
          <RiskMap
            risks={placed}
            scale={5}
            top={ordered.filter((e) => e.needsAttention).map((e) => e.id)}
            title={sentence}
            words={{ likelihood: LIKELIHOOD_WORDS.map((x) => p.likelihood[x]), impact: IMPACT_WORDS.map((x) => p.impact[x]) }}
            onCellPress={(c) => setCell(c.riskIds.length ? c.riskIds : null)}
          />
          <Text variant="footnote" tone="muted">
            {manages ? `${p.riskRule} ${p.riskRuleGaps}` : p.riskRule}
          </Text>
          {grid === 5 && threeLevel.length > 0 ? (
            <View style={{ gap: space[1] }}>
              <Text variant="footnote" weight="600">
                {p.ratedOnThree}
              </Text>
              {threeLevel.map((e) => (
                <Button key={e.id} label={`${e.title} · ${p.rateOnFive}`} variant="quiet" size="small" onPress={() => open(e.id)} />
              ))}
            </View>
          ) : null}
        </View>
      );
  } else if (filter === 'assumptions') {
    // Each dot is named with its number and date, and "Late" where its date has passed, or that the work
    // resting on it is done and it asks whether it held; the open
    // assumptions with no date to verify by are listed beside the line, so the visual holds them all.
    const dots: DateLineMark[] = shown
      .filter((e) => e.dueOn)
      .map((e) => ({
        id: e.id,
        on: e.dueOn!,
        filled: e.status === 'confirmed',
        late: e.pastItsDate,
        short: e.label ?? undefined,
        label: interpolate(p.raid.dot, { label: `${e.label ?? ''} ${e.title}`.trim(), date: formatDate(t.locale, e.dueOn!), state: e.pastItsDate ? p.raid.dotLate : e.asksIfHeld ? p.raid.dotAsks : e.status === 'confirmed' ? p.raid.dotVerified : p.raid.dotOpen }),
      }));
    const undated = shown.filter((e) => !e.dueOn && e.open);
    visual =
      shown.length === 0 ? null : (
        <View style={{ gap: space[3] }}>
          {dots.length > 0 ? <DateLine marks={dots} today={today} title={sentence} summary={dots.map((d) => d.label).join('; ')} onOpen={open} /> : null}
          <UndatedList heading={p.raid.undated} items={undated.map((e) => ({ id: e.id, label: detailLine(t.locale, [e.label, e.title]) }))} onOpen={open} />
        </View>
      );
    listed = [...shown].sort((a, b) => Number(b.open) - Number(a.open) || Number(entryNeedsAttention(b)) - Number(entryNeedsAttention(a)) || (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'));
  } else {
    const parts = raidParts(shown, kinds);
    const bars: PartsBarsRow[] = parts.map((x) => {
      const kindName = p.kindsPlural[x.kind];
      const named = (key: string, count: number, word: string, role: Role) => ({ key, count, role, name: interpolate(p.raid.partName, { kind: kindName, part: interpolate(word, { count }) }) });
      return {
        key: x.kind,
        label: [interpolate(p.raid.bar, { kind: kindName, count: x.total }), x.late ? interpolate(p.raid.late, { count: x.late }) : null, x.attention ? interpolate(p.raid.attention, { count: x.attention }) : null].filter(Boolean).join(' · '),
        parts: [named('late', x.late, p.raid.late, 'red'), named('attention', x.attention, p.raid.attention, 'amber'), named('rest', x.rest, p.raid.rest, 'ink')],
      };
    });
    const summary = parts.map((x) => interpolate(p.raid.barName, { kind: p.kindsPlural[x.kind], count: x.total, late: x.late, attention: x.attention })).join('; ');
    visual = shown.length === 0 ? null : <PartsBars bars={bars} title={sentence} summary={summary} onPartPress={(kind, key) => setPart({ kind: kind as RaidKind, part: key })} />;
    const base = filter ? [...shown].sort((a, b) => Number(b.open) - Number(a.open) || Number(entryNeedsAttention(b)) - Number(entryNeedsAttention(a))) : raidInOrder(shown);
    listed = part
      ? base.filter((e) => e.kind === part.kind && e.open && (part.part === 'late' ? e.pastItsDate : part.part === 'attention' ? !e.pastItsDate && entryNeedsAttention(e) : !entryNeedsAttention(e)))
      : base;
  }

  const ids = new Set(all.map((e) => e.id));
  const mine = (proposals.data?.proposals ?? []).filter((x) => x.subjectTable === 'register_entry' && ids.has(x.subjectId));
  const threatens = (e: Entry) => linksOf(links.data?.links ?? [], e.id, (o, rel) => o.type === 'plan_task' && rel === 'threatens').map((l) => l.end.label ?? '');
  const f = (e: Entry, key: string) => {
    const v = (e.fields as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : '';
  };
  const date = (iso: string | null | undefined) => (iso ? formatDate(t.locale, iso) : '');
  const c = p.columns;
  const columns: FullColumn<Entry>[] =
    view === 'risks'
      ? [
          { key: 'number', label: c.number, text: (e) => e.label ?? '', compare: (a, b) => (a.number ?? 0) - (b.number ?? 0), width: 72 },
          { key: 'risk', label: c.risk, text: (e) => e.title },
          { key: 'cause', label: p.fields.cause, text: (e) => f(e, 'cause') },
          { key: 'effect', label: p.fields.effect, text: (e) => f(e, 'effect') },
          { key: 'likelihood', label: p.fields.likelihood, text: (e) => ratingWord(w, 'likelihood', ((e.fields as Record<string, unknown>).likelihood ?? null) as never) ?? '' },
          { key: 'impact', label: p.fields.impact, text: (e) => ratingWord(w, 'impact', ((e.fields as Record<string, unknown>).impact ?? null) as never) ?? '' },
          { key: 'owner', label: c.owner, text: (e) => personWord(w, e.owner) },
          { key: 'response', label: p.fields.response, text: (e) => f(e, 'response') },
          { key: 'earlySign', label: p.fields.earlySign, text: (e) => f(e, 'earlySign') },
          { key: 'reviewOn', label: c.reviewOn, text: (e) => date(e.reviewOn), compare: (a, b) => (a.reviewOn ?? '').localeCompare(b.reviewOn ?? '') },
          { key: 'lastReviewed', label: c.lastReviewed, text: (e) => date(e.lastReviewedOn) },
          { key: 'status', label: c.status, text: (e) => statusWord(w, e.kind, e.status) },
          { key: 'threatens', label: c.threatens, text: (e) => threatens(e).join(', ') },
          { key: 'sources', label: c.sources, text: (e) => sourcesText(w, e, clauses.data?.clauses) },
          { key: 'sharing', label: c.sharing, text: (e) => (e.sharing === 'external_safe' ? p.yes : p.no) },
        ]
      : [
          { key: 'number', label: c.number, text: (e) => e.label ?? '', compare: (a, b) => (a.number ?? 0) - (b.number ?? 0), width: 72 },
          { key: 'title', label: c.title, text: (e) => e.title },
          { key: 'kind', label: c.kind, text: (e) => p.kinds[e.kind] },
          { key: 'owner', label: c.owner, text: (e) => answersFor(w, e) },
          { key: 'status', label: c.status, text: (e) => statusWord(w, e.kind, e.status) },
          { key: 'date', label: c.dateThatMatters, text: (e) => dueWord(w, e) ?? '', compare: (a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? '') },
          { key: 'raised', label: c.raisedOn, text: (e) => date(e.raisedOn) },
          { key: 'closed', label: c.closedOn, text: (e) => date(e.closedOn) },
          { key: 'attention', label: c.attention, text: (e) => (entryNeedsAttention(e) ? p.yes : p.no) },
          { key: 'sources', label: c.sources, text: (e) => sourcesText(w, e, clauses.data?.clauses) },
          { key: 'sharing', label: c.sharing, text: (e) => (e.sharing === 'external_safe' ? p.yes : p.no) },
        ];

  const emptyHow = view === 'risks' ? p.risks.emptyHow : filter ? p.raid.emptyHowKinds[filter] : p.raid.emptyHow;
  const chosen = cell ?? part;
  return (
    <RegisterShell
      title={p.pages.risks}
      register={name}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view={view}
      onView={(v) => {
        setCell(null);
        setPart(null);
        go(viewHref('risks', v, offered));
      }}
      filters={view === 'raid' ? { offered: filters, value: filter, onChange: (x) => (setPart(null), go(viewHref('risks', 'raid', offered, x))) } : null}
      main={manages ? { label: view === 'raid' && !filter ? p.addEntry : p.add[addKind], icon: PlusIcon, onPress: () => setAdding(true) } : undefined}
    >
      <AnswerCard sentence={sentence} note={shown.length ? undefined : emptyHow} onTable={shown.length ? () => setTable(true) : undefined} onExport={shown.length ? () => setExporting(true) : undefined} testID="register-answer">
        {visual}
      </AnswerCard>
      {chosen ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={p.risks.showEvery} variant="quiet" size="small" onPress={() => (setCell(null), setPart(null))} />
        </View>
      ) : null}
      <RowsGroup label={name} rows={listed.map(rowOf)} onOpen={open} />
      {manages ? <RegisterGaps register={view === 'risks' ? 'risks' : (filter ?? 'raid')} /> : null}
      {manages ? (
        <DraftsGroup
          table="register_entry"
          drafts={drafts.map((d) => ({ id: d.id, version: d.version, title: d.title, subtitle: p.kinds[d.kind], byDeputy: d.origin === 'deputy' }))}
          onOpen={open}
        />
      ) : null}
      {manages ? <ProposalsGroup proposals={mine} /> : null}
      {manages && filter === 'issues' ? (
        <RowsGroup
          title={p.raid.fromReading}
          label={p.raid.fromReading}
          rows={readingIssues.map((x) => ({ id: x.id, title: x.title, subtitle: null }))}
          onOpen={() => go('/plan/documents/review?tab=issues')}
        />
      ) : null}
      {manages && filter === 'dependencies' ? (
        <RowsGroup
          title={p.raid.fromContract}
          label={p.raid.fromContract}
          rows={contractDuties(calendar.data, today).map((d) => ({ id: d.key, title: d.label, subtitle: detailLine(t.locale, [d.on ? formatDate(t.locale, d.on) : p.raid.noContractDate, d.mark === 'late' ? null : d.mark ? p.raid.marks[d.mark] : null]) || null, flag: d.mark === 'late' ? t.m.visuals.late : null }))}
          onOpen={() => go('/plan/contract?view=dates')}
        />
      ) : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name })} columns={columns} rows={view === 'risks' ? risksInOrder(shown) : shown} rowKey={(e) => e.id} isOpen={(e) => e.open} onRow={(e) => (setTable(false), open(e.id))} />
      <ExportSheet open={exporting} register={register} onClose={() => setExporting(false)} />
      {adding ? <EntryForm open kind={addKind} kinds={view === 'raid' && !filter ? RAID_KINDS : undefined} onClose={() => setAdding(false)} /> : null}
      <EntrySheet entryId={params.entry ?? null} onClose={() => router.setParams({ entry: undefined })} />
    </RegisterShell>
  );
}
