/**
 * One plan (docs/ui/pages/paper.md, section 5): the document its reader gets, written over where it stands, with the second
 * opinion beside the words it is about. The one who approves it counts down what is left to settle, and then approves it.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { PLAN_KINDS, PLAN_REGISTER, isRegisterPlan, type PlanKind } from '@almodeer/domain';
import { deputyDoneWords, interpolate, messages, personName, planPageWords, plansPageWords, planVersion, pluralise } from '@almodeer/i18n';
import { ClauseSources } from '../contract/clauses';
import { Act, Acts, BackTo, Brief, Demo, Loading, NotLoaded, NotSaved, NotShared, Paper, Second, Tool, useEnded, useInFrame, useLanding, useLook, useTell, Words, type LineNote, type MenuWay } from '../kit';
import { Outline, OutlineChip, PaperMore, useSpots } from '../kit/sheet';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useProjectManager } from '../living/outgoing/useOutgoingPage';
import { ExportPanel } from '../registers/ExportPanel';
import { registerHref } from '../registers/registerHref';
import { PAGE_HREF } from '../shell/nav';
import { useTurn } from '../state/goOn';
import { useSession } from '../state/session';
import { DownloadSimpleIcon } from '../ui/icons';
import { aboutPlan } from './About';
import { ApprovePlan, type Approving } from './ApprovePlan';
import { isRunning, runErrorText, usePlanList, type PlanPage as Served } from './data';
import { FillPanel } from './FillPanel';
import { FirstFactGo, goesOn, useFirstFact } from './FirstFact';
import { nothingIn } from './nextAction';
import { NotHere } from './NotHere';
import { partName, partsOf, partWith, type PlanPart } from './parts';
import { canAct, PlanAction, SaveState, saysMore, useVersions, VersionChip } from './PlanLine';
import { NoteName, PointNote } from './PointNote';
import { theNumber, toRegister, type PointCard } from './points';
import { Meanwhile, SectionPanel, type OpenSection } from './SectionPanel';
import { ClausesFrom } from './sheet/Cites';
import { OnSheetContext, type OnSheet } from './sheet/onSheet';
import { PlanSheet } from './sheet/PlanSheet';
import { usePlan, usePlanChanges, type Desk, type PlanChanges } from './usePlan';
import { usePoints } from './usePoints';
import { WritePlans } from './WritePlans';

/** Back to the plans, or to Plan for whoever isn't shown this one: they may not be shown the plans either. */
const useBack = (shown = true) => {
  const { m } = useLook();
  return shown ? { words: m.plans.title, href: PAGE_HREF.plans } : { words: m.nav.spaces.plan, href: '/plan' as const };
};

/** Its name on the page, and inside a sentence. The Schedule of a project in Sprints is its release plan. */
function useNames(kind: PlanKind, releasePlan: boolean) {
  const { m } = useLook();
  return releasePlan ? { name: m.agilePlan.plan.releasePlan, named: m.agilePlan.plan.releasePlanInSentence } : { name: m.planKinds[kind], named: m.planKindsInSentence[kind] };
}

export interface PlanPageProps {
  kind: string;
  versionId?: string | undefined;
  /** The part an address opens it at: `second-opinion`, `section-objectives`, `entry-r1`. */
  focus?: string | undefined;
}

export function PlanPage({ kind, ...at }: PlanPageProps) {
  const known = (PLAN_KINDS as readonly string[]).includes(kind);
  return known ? <OnePlan key={kind} kind={kind as PlanKind} {...at} /> : <Unknown />;
}

function Unknown() {
  const { m } = useLook();
  const back = useBack(false);
  useInFrame({ name: m.plans.title, back });
  return <Brief name={m.plans.title} waiting top={<NotShared back={back} />} />;
}

/** A draft made of a register that holds nothing: there is no paper to read, to check or to approve. */
const nothingOn = ({ page, version }: Desk): boolean =>
  nothingIn({ fromRegister: page.fromRegister, current: version, approved: page.versions.some((v) => v.status === 'approved') });

function OnePlan({ kind, versionId, focus }: Omit<PlanPageProps, 'kind'> & { kind: PlanKind }) {
  const { read, page, desk, refresh, why } = usePlan(kind, versionId);
  const closed = !page && ['notAllowed', 'FORBIDDEN', 'notFound', 'NOT_FOUND'].includes(errorCode(read.error) ?? '');
  const back = useBack(!closed);
  const { name, named } = useNames(kind, page?.releasePlan === true);
  const written = desk && !nothingOn(desk) ? desk : null;
  const paper = !!written || read.isPending;
  useInFrame({ name, back, wide: paper, quiet: paper, alone: paper });
  if (written) return <Written desk={written} name={name} named={named} refresh={refresh} why={why} focus={focus} />;
  if (read.isPending) {
    return (
      <Paper name={name} back={back}>
        <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
      </Paper>
    );
  }
  if (page) return <Unwritten page={page} name={name} named={named} />;
  return <Brief name={name} back={<BackTo {...back} />} waiting top={closed ? <NotShared back={back} /> : <NotLoaded error={read.error} onRetry={() => void read.refetch()} />} />;
}

/** Nothing of it is there for this person yet: what it waits for, and the one way on. */
function Unwritten({ page, name, named }: { page: Served; name: string; named: string }) {
  const { locale } = useLook();
  const w = planPageWords(locale).none;
  const back = useBack();
  const { project } = useSession();
  const manager = useProjectManager();
  const [writing, setWriting] = useState(false);
  const turn = useTurn(writing, setWriting);
  const { kind, canManage } = page;
  const plans = usePlanList();
  const list = plans.data?.visible ? plans.data : null;
  const of = list?.plans.find((p) => p.kind === kind);
  const deputy = list?.ai.available ?? true;
  const before = !!list?.canManage && !list.factCount;
  const { is: first, asked } = useFirstFact(before, deputy);
  const waits = [plans, ...asked];
  const failed = waits.find((q) => q.isError && !q.data);
  const coming = !plans.data || (before && !first);
  const says = (): ReactNode => {
    if (canManage && isRegisterPlan(kind)) return <NotHere words={w.is} known={w.empty} start={{ words: planPageWords(locale).register.go, href: registerHref(PLAN_REGISTER[kind]) }} />;
    if (canManage) {
      if (failed) return <NotLoaded error={failed.error} onRetry={() => waits.forEach((q) => void (q.isError && q.refetch()))} />;
      // What comes before it is known, or that nothing does, before a word of it is said.
      if (coming) return <Loading blocks={[{ kind: 'title' }, { kind: 'button' }]} />;
      const plan = { plan: locale === 'en' ? named.charAt(0).toUpperCase() + named.slice(1) : named };
      const open = !!of && !project?.archivedOn;
      const all = plansPageWords(locale);
      if (first) return <NotHere words={w.is} known={`${interpolate(w.from, plan)} ${all.line.first[first]}`} way={open && goesOn(first) ? <FirstFactGo is={first} /> : null} />;
      return <NotHere words={w.is} known={interpolate(w.write, plan)} start={open ? { words: deputy ? w.go : pluralise(locale, all.write.alone, 1), onPress: () => setWriting(true) } : undefined} />;
    }
    if (isRegisterPlan(kind)) return <NotHere words={w.register} start={{ words: planPageWords(locale).register.go, href: registerHref(PLAN_REGISTER[kind]) }} />;
    return <NotHere words={manager ? interpolate(w.wait, { name: personName(locale, manager) }) : w.waitAnyone} />;
  };
  return (
    <>
      <Brief name={name} back={<BackTo {...back} />} waiting={canManage && !isRegisterPlan(kind) && (!!failed || coming)} top={says()} />
      {writing && of ? <WritePlans plans={[{ of, name, named }]} deputy={deputy} onClose={() => turn(false)} /> : null}
    </>
  );
}

type Opened = { is: 'section'; at: OpenSection } | { is: 'fill'; card: PointCard } | { is: 'approve'; of: Approving } | { is: 'download' } | { is: 'again' };

function Written({ desk, name, named, refresh, why, focus }: { desk: Desk; name: string; named: string; refresh: () => Promise<unknown>; why: (error: unknown) => string; focus: string | undefined }) {
  const { locale, layout, m } = useLook();
  const w = planPageWords(locale);
  const phone = layout === 'phone';
  const { org, project } = useSession();
  const router = useRouter();
  const client = useTRPCClient();
  const back = useBack();
  const land = useLanding();
  const spots = useSpots();
  const { spot, goTo, reached } = spots;
  const manager = useProjectManager();
  const own = usePlanList().data;
  const list = own?.visible ? own : null;
  const deputy = list?.ai.available ?? true;
  const points = usePoints(desk);
  const changes = usePlanChanges(desk, refresh);
  const [open, setOpen] = useState<Opened | null>(null);
  const [opening, setOpening] = useState(false);
  const [here, setHere] = useState<string | null>(null);
  const [ask, setAsk] = useState<OnSheet['ask']>(null);
  const { page, version, content, editable } = desk;
  const { kind } = page;
  const done = deputyDoneWords(locale);
  const { review } = page;
  useEnded(desk.drafting, page.draftRun?.status === 'failed' ? w.failed.title : done.plan, kind);
  useEnded(isRunning(review?.status), review?.status === 'failed' ? interpolate(w.opinion.failed, { why: runErrorText(m, review.errorCode) }) : [done.checked, review?.open ? pluralise(locale, w.parts.left, review.open) : review?.total ? w.opinion.settled : w.opinion.sound].join('. '), kind);
  const turn = useTurn(open, setOpen);
  const shut = () => turn(null);
  const parts = useMemo(() => partsOf(kind, content), [kind, content]);
  const answers = page.canManage && version.status === 'draft' && version.isCurrent && !desk.closed && !desk.drafting;
  const moved = answers && editable && page.scheduleOutOfDate;
  const cards = answers ? points.cards : [];
  const waits = (answers ? points.open : 0) + (moved ? 1 : 0);
  const show = (id: string | undefined) => router.setParams({ version: id, focus: undefined });
  const inPlace = editable && layout === 'desktop';

  /** To the words a point is about, to change them there, or where its section opens. */
  const change = (card: PointCard) => {
    const part = partWith(parts, card.section);
    if (!part) return;
    const block = content.sections[card.section]?.block;
    if (inPlace && (block === 'text' || block === 'list')) {
      const words = card.asks === 'number' ? (theNumber(card.points[0]?.subject ?? '') ?? '') : '';
      setAsk((was) => ({ section: card.section, entryId: card.entryId, words, turn: (was?.turn ?? 0) + 1 }));
      goTo(card.entryId ? `entry:${card.entryId}` : `part:${part.key}`);
    } else setOpen({ is: 'section', at: { part, entryId: card.entryId } });
  };

  // One after the other: the next that waits, after the one that was gone to last.
  const last = useRef<string | null>(null);
  const settle = () => {
    const all = [...(moved ? ['dates'] : []), ...cards.filter((c) => c.open).map((c) => c.id)];
    const next = all[(all.indexOf(last.current ?? '') + 1) % all.length];
    if (!next) return;
    last.current = next;
    goTo(`note:${next}`);
    land(`note:${next}`);
  };
  const toBoth = (section: string) => {
    const part = partWith(parts, section);
    if (part) goTo(`part:${part.key}`);
  };
  const approve = async () => {
    setOpening(true);
    try {
      // What is approved is what stands here now, so what was typed is kept first.
      if (await desk.flush()) turn({ is: 'approve', of: { versionId: version.id, rowVersion: desk.rowVersion() } });
      else tell(w.unsaved);
    } finally {
      setOpening(false);
    }
  };

  // Reached from Today, a decision or a search: that part, once.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !focus) return;
    arrived.current = true;
    const key = focus === 'second-opinion' ? null : focus.replace(/^section-/, '');
    const part = key && !key.startsWith('entry-') ? partWith(parts, key) : null;
    const first = cards.find((c) => c.open)?.id;
    const to = key === null ? (first ? `note:${first}` : null) : key.startsWith('entry-') ? `entry:${key.slice('entry-'.length)}` : part ? `part:${part.key}` : null;
    if (to) setTimeout(() => goTo(to, true), 0);
  }, [focus, parts, cards, goTo]);

  const leads = toRegister(kind, cards);
  const noteWords = (card: PointCard) => <PointNote card={card} desk={desk} points={points} leads={card.id === leads} why={why} onChange={change} onFill={(of) => setOpen({ is: 'fill', card: of })} />;
  const notes = (section: string) => {
    const by = new Map<string | null, LineNote[]>();
    const add = (at: string | null, note: LineNote) => by.set(at, [...(by.get(at) ?? []), note]);
    if (section === 'milestones' && moved) add(null, { key: 'dates', asks: true, spot: spot('note:dates'), words: <MovedDates changes={changes} why={why} /> });
    if (section === 'milestones' && kind === 'schedule' && page.lateWork > 0) add(null, { key: 'late', words: <LateWork count={page.lateWork} manages={page.canManage} /> });
    for (const card of cards) if (card.section === section) add(card.entryId, { key: card.id, asks: true, spot: spot(`note:${card.id}`), words: noteWords(card) });
    return by;
  };
  const marked = (section: string, entryId: string | null) => {
    const card = cards.find((c) => c.asks === 'number' && c.open > 0 && c.section === section && c.entryId === entryId);
    return card ? theNumber(card.points[0]?.subject ?? '') : null;
  };
  const on: OnSheet = { desk, asOf: version.approvedOn ?? version.updatedOn, inPlace, spot, notes, marked, ask };

  const waitsIn = (part: PlanPart) => {
    const n = cards.filter((c) => part.defs.some((d) => d.key === c.section)).reduce((sum, c) => sum + c.open, 0) + (moved && part.defs.some((d) => d.key === 'milestones') ? 1 : 0);
    return n ? [pluralise(locale, w.parts.waits, n)] : [];
  };
  const outlined = parts.length > 1 ? parts.map((p) => ({ id: p.key, words: partName(locale, kind, p), waits: waitsIn(p) })) : [];
  const about = { label: interpolate(w.parts.label, { plan: named }), parts: outlined, onGo: (id: string) => goTo(`part:${id}`) };
  const canStart = page.canManage && !desk.closed && !page.fromRegister && !!page.documentId && !page.versions.some((v) => v.status === 'draft') && page.versions.some((v) => v.status === 'approved');
  const newest = Math.max(...page.versions.map((v) => v.number), version.number);
  const tell = useTell();
  const start: MenuWay | null = canStart
    ? {
        words: interpolate(w.version.start, { number: String(newest + 1) }),
        onPress: () =>
          changes.start.mutate(undefined, {
            onSuccess: () => {
              tell(interpolate(w.told.started, { number: String(newest + 1) }));
              show(undefined);
            },
          }),
      }
    : null;
  const versions = useVersions(desk, show);
  const download: MenuWay = { words: w.menu.download, onPress: () => setOpen({ is: 'download' }) };
  const ways: MenuWay[] = [
    ...(answers && !page.fromRegister ? [{ words: w.menu.again, onPress: () => setOpen({ is: 'again' }) }] : []),
    ...(answers && page.review && !['queued', 'running'].includes(page.review.status) ? [{ words: w.menu.opinion, onPress: () => changes.ask.mutate(undefined, { onSuccess: () => (tell(deputy ? w.told.asked : w.told.checked), land('about')) }) }] : []),
  ];
  const oldOnes = phone ? [versions.length > 1 ? versions : [], start ? [start] : []] : [];
  // Someone who only reads it has one thing to do with it, which stands in the line itself.
  const reads = !page.canManage && oldOnes.every((g) => !g.length);
  const menu = reads ? (
    phone ? (
      <Tool icon={DownloadSimpleIcon} label={w.menu.download} onPress={() => setOpen({ is: 'download' })} />
    ) : (
      <Second onPress={() => setOpen({ is: 'download' })}>{w.menu.download}</Second>
    )
  ) : (
    <PaperMore groups={[...oldOnes, [download, ...ways]]} />
  );
  const action = <PlanAction desk={desk} waits={waits} manager={manager} opening={opening} onSettle={settle} onApprove={() => void approve()} />;
  const hasAction = canAct(desk);
  const state = planVersion({ locale, today: version.updatedOn }, version);
  const of = list?.plans.find((p) => p.kind === kind);

  return (
    <OnSheetContext.Provider value={on}>
      <ClausesFrom value={desk.clausesOf}>
        <ClauseSources>
          <Paper
            name={name}
            state={state}
            version={<VersionChip desk={desk} onShow={show} start={start} onBoth={toBoth} />}
            back={back}
            language={content.language}
            onScroll={() => setHere(reached(outlined.map((p) => `part:${p.id}`))?.slice('part:'.length) ?? null)}
            end={
              <>
                {menu}
                {phone || !hasAction ? null : action}
              </>
            }
            foot={phone && hasAction ? action : undefined}
            outline={outlined.length ? <Outline {...about} here={here ?? outlined[0]!.id} /> : undefined}
            above={(hasOutline) => (hasOutline || !outlined.length ? null : <Jump chip={<OutlineChip {...about} words={pluralise(locale, w.parts.count, outlined.length)} />} remains={phone && saysMore(desk) ? <SaveState desk={desk} onBoth={toBoth} /> : answers && (page.review || moved) ? <Words as="note" tone="mute">{waits ? pluralise(locale, w.parts.left, waits) : w.parts.none}</Words> : null} />)}
            aside={aboutPlan({ desk, named, waits, noted: leads !== null, changes, deputy, why, onShow: show, onAgain: () => setOpen({ is: 'again' }) })}
            below={
              version.handWritten ? (
                <Words as="note" tone="mute">
                  {m.plans.withDeputy} <Demo />
                </Words>
              ) : undefined
            }
          >
            <PlanSheet
              name={page.releasePlan ? messages(content.language).agilePlan.plan.releasePlan : kind === 'charter' ? planPageWords(content.language).sheet.charter : messages(content.language).planKinds[kind]}
              from={org.name}
              project={project?.name ?? ''}
              parts={parts}
              onChange={editable ? (part) => setOpen({ is: 'section', at: { part } }) : undefined}
              before={editable && desk.written.meanwhile ? (part) => part.defs.map((d) => <Meanwhile key={d.key} section={d.key} title={partName(locale, kind, part)} />) : undefined}
            />
          </Paper>
          {open?.is === 'section' ? <SectionPanel key={`${open.at.part} ${open.at.entryId ?? ''}`} open={open.at} title={partName(locale, kind, open.at.part)} why={why} onClose={shut} /> : null}
        </ClauseSources>
      </ClausesFrom>
      {open?.is === 'fill' ? (
        <FillPanel
          key={open.card.id}
          card={open.card}
          desk={desk}
          why={why}
          onClose={shut}
          onDone={() => {
            if (shut()) land(`note:${open.card.id}`);
          }}
        />
      ) : null}
      {open?.is === 'approve' ? <ApprovePlan key={open.of.versionId} of={open.of} desk={desk} named={named} changes={changes} why={why} onClose={shut} /> : null}
      {open?.is === 'again' && of ? <WritePlans again plans={[{ of, name, named }]} deputy={deputy} onClose={shut} /> : null}
      <ExportPanel
        open={open?.is === 'download'}
        onClose={shut}
        title={interpolate(w.download, { plan: named })}
        formats={['docx', 'pdf']}
        language={content.language}
        link={({ format, language }) => client.plans.export.mutate({ versionId: version.id, format: format === 'pdf' ? 'pdf' : 'docx', language })}
      />
    </OnSheetContext.Provider>
  );
}

/** Where the sheet has no outline beside it: the way to its sections, and how much is left. */
function Jump({ chip, remains }: { chip: ReactNode; remains: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20 }}>
      {chip}
      {remains}
    </View>
  );
}

/** The Schedule moved after this draft was written, and the draft still says the days before. */
function MovedDates({ changes: { dates }, why }: { changes: PlanChanges; why: (error: unknown) => string }) {
  const { locale } = useLook();
  const w = planPageWords(locale).dates;
  const tell = useTell();
  const land = useLanding();
  return (
    <View>
      <NoteName id="dates">{w.title}</NoteName>
      <Words as="note" style={{ marginTop: 4 }}>
        {w.body}
      </Words>
      <Acts>
        <Second
          small
          waiting={dates.isPending}
          onPress={() =>
            dates.mutate(undefined, {
              onSuccess: () => {
                tell(w.told);
                land('approve');
              },
            })
          }
        >
          {w.go}
        </Second>
      </Acts>
      {dates.error ? <NotSaved error={dates.error} why={why(dates.error)} /> : null}
    </View>
  );
}

/** Its planned days take it that late work catches up. */
function LateWork({ count, manages }: { count: number; manages: boolean }) {
  const { locale, m } = useLook();
  return (
    <View>
      <Words as="note">{`${m.plans.lateWarning} ${pluralise(locale, m.plans.lateDetail, count)}`}</Words>
      {manages ? (
        <Acts>
          <Act small href={PAGE_HREF.schedule}>
            {planPageWords(locale).late.go}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}
