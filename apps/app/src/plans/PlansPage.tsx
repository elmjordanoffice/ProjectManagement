/**
 * Plan → Charter and plans: the documents the project is run by, as the papers they are. Which of them waits for its
 * reader, what for, and the one action that takes it further; then the two papers for the kick-off, and what has gone to
 * the client. A brief. The team and the sponsor find what was approved.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { isRegisterPlan, PLAN_REGISTER } from '@almodeer/domain';
import { headlines, interpolate, kickoffHeld, kickoffPageWords, kickoffStands, personName, planLacks, planPageWords, planStands, plansPageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Band, Brief, Go, Heading, LargeThing, Loading, NotLoaded, NotSaved, NotShared, Row, Rows, useInFrame, useLook, usePage, useTell, Words, type Headline } from '../kit';
import { Cover, coverHeight, Filed, FiledRow, NoCover, type CoverOf } from '../kit/sheet';
import { useProjectManager } from '../living/outgoing/useOutgoingPage';
import { usePlanLive } from '../plan/data';
import { usePageViews } from '../registers/data';
import { registerHref } from '../registers/registerHref';
import { PAGE_HREF } from '../shell/nav';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { runErrorText, type KickoffDrafts } from './data';
import { FirstFactGo, goesOn } from './FirstFact';
import { waitsOnYou } from './nextAction';
import { usePlansPage, usePlanWork, type Plan, type Plans } from './usePlansPage';
import { WritePlans } from './WritePlans';

export default function PlansPage() {
  const { m } = useLook();
  const name = m.nav.plans;
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  useInFrame({ name, back });
  // Someone else writing or approving changes what stands here.
  usePlanLive();
  const { data, failed } = usePlansPage();
  if (failed) return <Brief name={name} waiting top={<NotLoaded error={failed.error} onRetry={failed.retry} />} />;
  if (!data) return <Brief name={name} waiting top={<Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 330 }, { kind: 'button' }]} />} />;
  if (data === 'closed') return <Brief name={name} waiting top={<NotShared back={back} />} />;
  return <Shown name={name} data={data} />;
}

function Shown({ name, data }: { name: string; data: Plans }) {
  const { layout, locale, scale } = useLook();
  const { project, projectRole } = useSession();
  const manages = data.canManage && !project?.archivedOn;
  const [writing, setWriting] = useState<{ plans: Plan[]; again: boolean } | null>(null);
  const shut = useShut(writing, setWriting);
  const rows = layout === 'phone' || scale >= 1.5;
  const at = { locale, today: data.today };
  const registers = projectRole === 'team';
  const { kickoff } = data;
  const under = !!kickoff || registers || (rows && data.plans.length > 0);
  const papers = rows || !written(data) ? null : <Papers data={data} />;
  const toWrite = rows || !data.plans.length || written(data) ? null : <ToWrite data={data} />;
  const apart = layout === 'phone' ? 18 : 28;
  const next = manages ? <Next data={data} onWrite={(plans, again) => setWriting({ plans, again })} /> : null;
  return (
    <Brief
      name={name}
      top={
        <View style={{ gap: apart }}>
          <LargeThing says={headlineOf(data, at)} line={useLine(data)} />
          {papers || toWrite ? null : next}
        </View>
      }
      first={
        papers || toWrite ? (
          <View style={{ gap: apart }}>
            {papers}
            {next}
            {toWrite}
          </View>
        ) : null
      }
    >
      {under ? (
        <Band>
          <View style={{ gap: layout === 'phone' ? 36 : 44 }}>
            {rows && data.plans.length ? written(data) ? <PaperRows data={data} /> : <ToWrite data={data} /> : null}
            {kickoff ? <ForKickoff of={kickoff} today={data.today} rows={rows} /> : null}
            {registers ? <InRegisters /> : null}
          </View>
        </Band>
      ) : null}
      {writing ? <WritePlans key={writing.plans.map((p) => p.of.kind).join()} {...writing} deputy={data.deputy} onClose={shut} /> : null}
    </Brief>
  );
}

const written = (data: Plans) => data.plans.length - data.missing.length;

function headlineOf(data: Plans, at: { locale: 'en' | 'ar'; today: string }): Headline {
  const says = headlines.plans;
  const { stand } = data;
  switch (stand.is) {
    case 'readable':
      return says.open(at, stand);
    case 'unwritten':
    case 'unapproved':
    case 'newer':
      return says[stand.is](at, stand);
    case 'waits':
      return says.wait(at);
    default:
      return says[stand.is](at);
  }
}

/** Whose turn it is and why, in a sentence. */
function useLine(data: Plans): string | null {
  const { locale, m } = useLook();
  const w = plansPageWords(locale).line;
  const manager = useProjectManager();
  const by = (known: string, unknown: string, of: Record<string, string> = {}) => (manager ? interpolate(known, { ...of, name: personName(locale, manager) }) : interpolate(unknown, of));
  const { project } = useSession();
  if (!data.canManage) return data.approved === 0 ? by(w.readers, w.readersAnyone) : null;
  if (project?.archivedOn) return null;
  const working = data.plans.filter((p) => p.action.key === 'drafting');
  if (working.length) return working.length === 1 ? interpolate(w.writing, { plan: working[0]!.named }) : pluralise(locale, w.writingMany, working.length);
  const next = data.next;
  if (next) {
    const plan = { plan: next.named };
    switch (next.action.key) {
      case 'failed':
        return interpolate(w.failed, { ...plan, why: runErrorText(m, next.action.code) });
      case 'answer':
        return pluralise(locale, w.answer, next.action.count, plan);
      case 'ask':
        // What the plan lacks is known before anyone gives an opinion on it.
        return [planLacks(locale, next.of.gaps), interpolate(data.deputy ? w.ask : w.askAlone, plan)].filter(Boolean).join(' ');
      case 'askAgain':
        return interpolate(w.askAgain, plan);
      case 'empty':
        return interpolate(w.empty, plan);
      default:
        return interpolate(w.approve, plan);
    }
  }
  if (!written(data)) return data.first ? `${w.from} ${w.first[data.first]}` : data.deputy ? pluralise(locale, w.write, data.facts) : w.writeAlone;
  const read = data.plans.find((p) => p.action.key === 'reviewing');
  if (read) return interpolate(w.reading, { plan: read.named });
  const other = data.plans.find((p) => p.action.key === 'approveOther');
  if (other) return by(w.approveOther, w.approveAnyone, { plan: other.named });
  if (data.approved < data.plans.length) return null;
  return data.newer ? w.newer : w.all;
}

/** What takes the next plan further, and having the rest written. */
function Next({ data, onWrite }: { data: Plans; onWrite: (plans: Plan[], again: boolean) => void }) {
  const { layout, locale } = useLook();
  const w = plansPageWords(locale).go;
  const { ask, why } = usePlanWork();
  const tell = useTell();
  const { next, missing } = data;
  const wide = layout === 'phone';
  const busy = data.plans.some((p) => p.action.key === 'drafting');
  const none = !written(data);
  const go = (): ReactNode => {
    if (none) {
      if (data.first) return goesOn(data.first) ? <FirstFactGo is={data.first} wide={wide} /> : null;
      return (
        <Go wide={wide} landing="write" onPress={() => onWrite(missing, false)}>
          {data.deputy ? w.write : w.writeAlone}
        </Go>
      );
    }
    if (!next) return null;
    const open = `${PAGE_HREF.plans}/${next.of.kind}`;
    switch (next.action.key) {
      case 'failed':
        return (
          <Go wide={wide} landing="write" onPress={() => onWrite([next], true)}>
            {w.failed}
          </Go>
        );
      case 'ask':
      case 'askAgain':
        return (
          <Go wide={wide} waiting={ask.isPending} onPress={() => next.of.current && ask.mutate(next.of.current.id, { onSuccess: () => tell(planPageWords(locale).told[data.deputy ? 'asked' : 'checked']) })}>
            {next.action.key === 'askAgain' ? w.askAgain : data.deputy ? w.ask : w.askAlone}
          </Go>
        );
      case 'answer':
        return (
          <Go wide={wide} href={`${open}?focus=second-opinion`}>
            {pluralise(locale, w.answer, next.action.count)}
          </Go>
        );
      case 'empty':
        return isRegisterPlan(next.of.kind) ? (
          <Go wide={wide} href={registerHref(PLAN_REGISTER[next.of.kind])}>
            {planPageWords(locale).register.go}
          </Go>
        ) : null;
      default:
        return (
          <Go wide={wide} href={open}>
            {w.approve}
          </Go>
        );
    }
  };
  const first = go();
  const rest = !none && missing.length && data.facts && !busy ? missing : null;
  if (!first && !rest) return null;
  const both = (
    <>
      {first}
      {rest ? (
        <Act landing="rest" onPress={() => onWrite(rest, false)}>
          {pluralise(locale, w.rest, rest.length)}
        </Act>
      ) : null}
    </>
  );
  return (
    <View>
      {wide ? <View style={{ gap: 8 }}>{both}</View> : <Acts>{both}</Acts>}
      {ask.error ? <NotSaved error={ask.error} why={why(ask.error)} /> : null}
    </View>
  );
}

/** What stands under a plan's name: its state and day, and what it waits for, in ink where that is its reader. */
function useSaid(today: string, brief: boolean): (p: Plan) => { notes: readonly string[]; waits: string | null } {
  const { locale } = useLook();
  const w = plansPageWords(locale).needs;
  const manager = useProjectManager();
  const need = ({ action, of }: Plan): string | null => {
    switch (action.key) {
      case 'answer':
        return pluralise(locale, w.answer, action.count);
      case 'approveOther':
        return manager ? interpolate(w.approveOther, { name: personName(locale, manager) }) : w.approveAnyone;
      case 'draft':
        return w.none;
      case 'approved':
        return null;
      case 'none':
        return of.current ? null : w.none;
      default:
        return w[action.key];
    }
  };
  return (p) => {
    const says = need(p);
    // While it is being written, the day it was drafted isn't known yet.
    const state = p.action.key === 'drafting' && !p.of.approved ? [] : planStands({ locale, today }, p.of, brief);
    return waitsOnYou(p.action) ? { notes: state, waits: says } : { notes: says ? [...state, says] : state, waits: null };
  };
}

const GAP = 20;
/** A page narrower than this has no room under it for a plan's name. */
const LEAST = 108;

/** Every plan as its own first page, on one foot. The one whose turn it is comes first and is the largest. */
function Papers({ data }: { data: Plans }) {
  const { layout, locale } = useLook();
  const { width } = usePage();
  const w = plansPageWords(locale);
  const said = useSaid(data.today, true);
  const n = data.plans.length;
  const first = layout === 'tablet' ? 0 : 200;
  const beside = Math.min(148, Math.floor((width - first - (n - 1) * GAP) / Math.max(1, n - 1)));
  const one = first > 0 && beside >= LEAST;
  // On a tablet, or with a sidebar beside a narrow window, they stand four on a line.
  const wide = (i: number) => (one ? (i ? beside : first) : Math.floor((width - 3 * GAP) / 4));
  return (
    <View role="list" aria-label={w.shelf} style={{ flexDirection: 'row', flexWrap: one ? 'nowrap' : 'wrap', columnGap: GAP, rowGap: 28 }}>
      {data.plans.map((p, i) => {
        const at = wide(i);
        return (
          <View key={p.of.kind} role="listitem">
            <Filed
              width={at}
              tall={coverHeight(wide(0))}
              cover={(on) => <PlanCover plan={p} width={at} on={on} />}
              name={p.name}
              {...said(p)}
              to={p.of.current || !data.canManage ? { href: `${PAGE_HREF.plans}/${p.of.kind}` } : null}
            />
          </View>
        );
      })}
    </View>
  );
}

/** What there is to write, while none of it is written: each plan and what it is for. */
function ToWrite({ data }: { data: Plans }) {
  const { c, layout, locale, m, scale } = useLook();
  const across = layout !== 'phone' && scale < 1.5;
  return (
    <View role="list" aria-label={plansPageWords(locale).shelf}>
      {data.plans.map((p, i) => (
        <View
          key={p.of.kind}
          role="listitem"
          style={{ borderTopWidth: i || across ? 1 : 0, borderTopColor: c.hair, paddingVertical: 13, flexDirection: across ? 'row' : 'column', columnGap: 24, rowGap: 2 }}
        >
          <Words weight="600" style={across ? { width: 236 * scale } : null}>
            {p.name}
          </Words>
          <Words tone="mute" style={across ? { flex: 1 } : null}>
            {m.planKindSummaries[p.of.kind]}
          </Words>
        </View>
      ))}
    </View>
  );
}

/** A plan's first page as it reads now. One that isn't written is the shape of a page, and nothing on it. */
function PlanCover({ plan, width, on }: { plan: Plan; width: number; on: boolean }) {
  const { locale } = useLook();
  return plan.of.current ? <Cover of={plan.cover ?? { language: locale, lines: [{ as: 'title', text: plan.name }] }} width={width} /> : <NoCover width={width} strong={on} />;
}

/** The same as rows, on a phone and in large letters. */
function PaperRows({ data }: { data: Plans }) {
  const { c, locale } = useLook();
  const w = plansPageWords(locale);
  const said = useSaid(data.today, false);
  return (
    <View role="list" aria-label={w.shelf}>
      {data.plans.map((p, i) => (
        <View key={p.of.kind} role="listitem" style={i ? { borderTopWidth: 1, borderTopColor: c.hair } : null}>
          <FiledRow
            cover={(on) => <PlanCover plan={p} width={56} on={on} />}
            name={p.name}
            {...said(p)}
            to={p.of.current || !data.canManage ? { href: `${PAGE_HREF.plans}/${p.of.kind}` } : null}
          />
        </View>
      ))}
    </View>
  );
}

type Draft = KickoffDrafts[number];

/** What the page of a draft for the kick-off says first, from its own words. */
function kickoffCover({ draft }: Draft): CoverOf | null {
  if (draft?.outline) return { language: draft.outline.language, lines: [{ as: 'title', text: draft.outline.slides[0]?.title ?? '' }, ...draft.outline.slides.slice(1, 9).map((s) => ({ as: 'heading' as const, text: s.title }))] };
  if (draft?.email) return { language: draft.email.language, lines: [{ as: 'heading', text: draft.email.subject }, ...draft.email.body.split('\n').filter(Boolean).slice(0, 9).map((text) => ({ as: 'text' as const, text }))] };
  return null;
}

type Kickoff = NonNullable<Plans['kickoff']>;
const begun = ({ draft, run }: Draft) => !!draft || !!run;

/** The outline of the slides and the first email: how far each is, and whether the email has gone. After the kick-off, the day it was held and what was written for it. */
function ForKickoff({ of, today, rows }: { of: Kickoff; today: string; rows: boolean }) {
  const { c, locale } = useLook();
  const { width } = usePage();
  const w = plansPageWords(locale).kickoff;
  const at = { locale, today };
  const held = kickoffHeld(at, of.started);
  const title = held ? w.record.title : w.title;
  // Only Deputy writes them, so without it neither waits for the charter.
  const off = !of.ai.available;
  const note = held ? `${held}.` : off ? kickoffPageWords(locale).off : of.charterApproved ? null : w.charter;
  const drafts = held ? of.drafts.filter(begun) : of.drafts;
  const across = rows ? '100%' : Math.min(400, Math.floor((width - 32) / 2));
  return (
    <View role="region" aria-label={title}>
      <Heading>{title}</Heading>
      {note ? (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {note}
        </Words>
      ) : null}
      <View role="list" style={{ flexDirection: rows ? 'column' : 'row', columnGap: 32, marginTop: 12 }}>
        {drafts.map((d, i) => {
          const cover = kickoffCover(d);
          return (
            <View key={d.kind} role="listitem" style={{ width: across, borderTopWidth: rows && !i ? 0 : 1, borderTopColor: c.hair }}>
              <FiledRow
                cover={(on) => (cover ? <Cover of={cover} width={56} /> : <NoCover width={56} strong={on} />)}
                name={d.kind === 'kickoff_outline' ? w.outline : w.email}
                notes={[kickoffStands(at, { kind: d.kind, charterApproved: of.charterApproved || off, run: d.run?.status ?? null, written: !!d.draft, sentOn: d.draft?.sentOn ?? null, held: !!held })]}
                to={{ href: `${PAGE_HREF.plans}/kickoff${d.kind === 'client_email' ? '?draft=email' : ''}` }}
              />
            </View>
          );
        })}
        {drafts.length ? null : (
          <View role="listitem" style={{ width: across, borderTopWidth: rows ? 0 : 1, borderTopColor: c.hair }}>
            <FiledRow cover={(on) => <NoCover width={56} strong={on} />} name={w.record.both} notes={[w.record.none]} to={{ href: `${PAGE_HREF.plans}/kickoff` }} />
          </View>
        )}
      </View>
    </View>
  );
}

/** A member of the team reads two of the plans as their registers, where their own entries are. */
function InRegisters() {
  const { locale, m, layout } = useLook();
  const w = plansPageWords(locale).registers;
  const holds = { risks: usePageViews('risks'), communication: usePageViews('stakeholders') };
  return (
    <View role="region" aria-label={w.title} style={{ maxWidth: layout === 'phone' ? undefined : 560 }}>
      <Heading>{w.title}</Heading>
      <Words as="note" tone="mute" style={{ marginTop: 4, marginBottom: 8 }}>
        {w.note}
      </Words>
      <Rows label={w.title}>
        {(['risks', 'communication'] as const).map((kind) => {
          const { offered, waits, failed } = holds[kind];
          // One that holds nothing of theirs says so here, rather than on a page that won't open.
          return offered.length || failed ? <Row key={kind} name={m.planKinds[kind]} open={{ href: registerHref(PLAN_REGISTER[kind]) }} caret /> : <Row key={kind} name={m.planKinds[kind]} note={waits ? undefined : w.none} />;
        })}
      </Rows>
    </View>
  );
}
