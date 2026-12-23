/**
 * Plan → Scope and quality → Benefits (docs/spaces-and-registers.md sections 3.3 and 6.12): how many are recorded and the
 * deliverables they rest on, each benefit joined to its deliverables; once a benefit's measuring has started, what each
 * benefit's values show (Phase 5b, benefits/BenefitsView.tsx). A confirmed benefit opens its own page.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { benefitsSentence, formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState } from '../ui';
import { DownloadSimpleIcon, ListBulletsIcon, PlusIcon } from '../ui/icons';
import { BenefitLinks, type BenefitNode } from '../visuals';
import { linksOf } from './compute';
import { useClauses, useEntries, useLinks, useRegisterReach, type Entry } from './data';
import { EntryForm } from './EntryForm';
import { EntrySheet } from './EntrySheet';
import { ExportSheet } from './ExportSheet';
import { FullTable, type FullColumn } from './FullTable';
import { AnswerCard, DraftsGroup, RegisterShell, RowsGroup } from './Page';
import { RegisterGaps } from './GapCheckList';
import { viewHref, viewsOffered } from './views';
import { useBenefits } from '../benefits/data';
import { BenefitsSkeleton, MeasuredBenefits, measuringStarted } from '../benefits/BenefitsView';
import { entryLine, personWord, statusWord, sourcesText } from './words';

function BenefitsView({ manages, onFailed }: { manages: boolean; onFailed: (failed: boolean) => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string }>();
  const entries = useEntries('benefits');
  const links = useLinks();
  const clauses = useClauses();
  // Phase 5b (docs/closure-and-portfolio.md section 5.6): what each benefit's values show, once measuring has started.
  const measured = useBenefits();
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  // While the page has failed, its "Try again" is the one main action: the header's is quiet until it loads.
  const failed = !entries.isPending && !measured.isPending && (!entries.data || !measured.data);
  useEffect(() => onFailed(failed), [failed, onFailed]);
  if (entries.isPending || measured.isPending) return <BenefitsSkeleton />;
  // Either part not loading means the benefits did not: "Benefits couldn't load." (docs/closure-and-portfolio.md section 3.5).
  if (!entries.data || !measured.data) return <ErrorState message={t.m.benefits.view.loadError} onRetry={() => void Promise.all([entries.refetch(), measured.refetch()])} detail={(entries.error ?? measured.error)?.message} />;
  const benefits = entries.data.entries;
  const restsOn = (e: Entry) => linksOf(links.data?.links ?? [], e.id, (o, rel) => o.type === 'deliverable' && rel === 'depends_on').map((l) => l.end.label ?? '');
  const deliverables = [...new Set(benefits.flatMap(restsOn))];
  const sentence = benefitsSentence(w, { total: benefits.length, deliverables: deliverables.length });
  const title = benefitsSentence(w, { total: benefits.length, deliverables: deliverables.length }, 'title');
  const nodes: BenefitNode[] = benefits.map((e) => ({ id: e.id, label: e.title, restsOn: restsOn(e) }));
  // A confirmed benefit opens its own page; a draft opens its sheet, to be confirmed or set aside.
  const open = (id: string) => router.push(`/plan/scope/benefits/${id}` as Href);
  const openDraft = (id: string) => router.setParams({ entry: id });
  const f = (e: Entry, key: string) => {
    const v = (e.fields as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : '';
  };
  const columns: FullColumn<Entry>[] = [
    { key: 'number', label: p.columns.number, text: (e) => e.label ?? '', width: 72 },
    { key: 'benefit', label: p.columns.benefit, text: (e) => e.title },
    { key: 'measure', label: p.fields.measure, text: (e) => f(e, 'measure') },
    { key: 'start', label: p.fields.startingValue, text: (e) => f(e, 'startingValue') },
    { key: 'target', label: p.fields.target, text: (e) => f(e, 'target') },
    { key: 'targetDate', label: p.fields.targetDate, text: (e) => (f(e, 'targetDate') ? formatDate(t.locale, f(e, 'targetDate')) : '') },
    { key: 'owner', label: p.columns.owner, text: (e) => personWord(w, e.owner) },
    { key: 'restsOn', label: p.columns.restsOnDeliverables, text: (e) => restsOn(e).join(', ') },
    { key: 'status', label: p.columns.status, text: (e) => statusWord(w, e.kind, e.status) },
    { key: 'sources', label: p.columns.sources, text: (e) => sourcesText(w, e, clauses.data?.clauses) },
  ];
  const below = (
    <>
      {manages ? <RegisterGaps register="benefits" /> : null}
      {manages ? <DraftsGroup table="register_entry" drafts={entries.data.drafts.map((d) => ({ id: d.id, version: d.version, title: d.title, subtitle: null, byDeputy: d.origin === 'deputy' }))} onOpen={openDraft} /> : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.benefits })} columns={columns} rows={benefits} rowKey={(e) => e.id} onRow={(e) => (setTable(false), open(e.id))} />
      <ExportSheet open={exporting} register="benefits" onClose={() => setExporting(false)} />
      <EntrySheet entryId={params.entry ?? null} onClose={() => router.setParams({ entry: undefined })} />
    </>
  );
  if (measuringStarted(measured.data)) {
    return (
      <MeasuredBenefits list={measured.data}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={p.fullTable} icon={ListBulletsIcon} size="small" onPress={() => setTable(true)} />
          <Button label={p.export} icon={DownloadSimpleIcon} size="small" onPress={() => setExporting(true)} />
        </View>
        {below}
      </MeasuredBenefits>
    );
  }
  return (
    <>
      <AnswerCard sentence={sentence} note={benefits.length ? undefined : p.benefits.emptyHow} onTable={benefits.length ? () => setTable(true) : undefined} onExport={benefits.length ? () => setExporting(true) : undefined} testID="register-answer">
        {benefits.length > 0 ? <BenefitLinks benefits={nodes} deliverables={deliverables.map((d) => ({ key: d, label: d }))} title={sentence} summary={title} onBenefitPress={open} /> : null}
      </AnswerCard>
      {/* On a phone the visual is itself the list, each benefit with what it rests on, so it is not listed twice. */}
      {t.layout === 'phone' ? null : <RowsGroup label={p.names.benefits} rows={benefits.map((e) => ({ id: e.id, title: e.title, subtitle: entryLine(w, e) }))} onOpen={open} />}
      {below}
    </>
  );
}

export function BenefitsScreen() {
  const t = useTheme();
  const p = t.m.registerPages;
  const router = useRouter();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);
  const offered = viewsOffered('scope', projectRole, reach.data?.views ?? null);
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  return (
    <RegisterShell
      title={p.pages.scope}
      register={p.names.benefits}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view="benefits"
      onView={(v) => (setAdding(false), router.push(viewHref('scope', v, offered) as Href))}
      main={!manages || failed ? undefined : { label: p.add.benefit, icon: PlusIcon, onPress: () => setAdding(true) }}
    >
      <BenefitsView manages={manages} onFailed={setFailed} />
      {adding ? <EntryForm open kind="benefit" onClose={() => setAdding(false)} /> : null}
    </RegisterShell>
  );
}
