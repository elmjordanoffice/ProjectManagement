/**
 * What is said of a plan as a whole, at the head of the column beside its sheet: that nobody has checked it yet, that
 * Deputy is at work on it, that every point is settled; and of an approved one, who approved it and what has changed since.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { isRegisterPlan, PLAN_REGISTER, planGaps } from '@almodeer/domain';
import { interpolate, isolate, personName, planLacks, planMarkNote, planPageWords, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Go, Lands, NotSaved, Second, useLook, useRest, useTell, Words } from '../kit';
import { isRunning, runErrorText } from './data';
import { registerHref } from '../registers/registerHref';
import { Head, Say } from './Head';
import { Ways } from './PointNote';
import type { Desk, PlanChanges } from './usePlan';

export interface AboutProps {
  desk: Desk;
  /** Its name inside a sentence: "the charter". */
  named: string;
  /** Points that a person has yet to answer. */
  waits: number;
  /** One of them has the way to the register. */
  noted: boolean;
  changes: PlanChanges;
  deputy: boolean;
  why: (error: unknown) => string;
  onShow: (versionId: string | undefined) => void;
  onAgain: () => void;
}

/** Nothing where nothing is to be said: the points beside the words speak for themselves. */
export function aboutPlan(props: AboutProps): ReactNode {
  const { desk } = props;
  const { page, version } = desk;
  if (version.status !== 'draft') return <Approved {...props} />;
  if (!page.canManage) return null;
  const parts = [draftingHead(props), page.fromRegister ? <FromRegister key="register" {...props} /> : null, page.changed?.length ? <ChangedSince key="changed" {...props} /> : null, desk.drafting ? null : opinionHead(props)].filter(Boolean);
  return parts.length ? <View style={{ rowGap: 24 }}>{parts}</View> : null;
}

function draftingHead(props: AboutProps): ReactNode {
  if (props.desk.drafting) return <Drafting key="draft" />;
  return props.desk.page.draftRun?.status === 'failed' ? <DraftFailed key="draft" {...props} /> : null;
}

function Drafting() {
  const { locale } = useLook();
  const w = planPageWords(locale).drafting;
  return (
    <Head title={w.title} deputy landing="about">
      <Say>{w.body}</Say>
    </Head>
  );
}

function DraftFailed({ desk, onAgain }: AboutProps) {
  const { locale, m } = useLook();
  const w = planPageWords(locale).failed;
  return (
    <Head title={w.title} deputy>
      <Say>{interpolate(w.body, { why: runErrorText(m, desk.page.draftRun?.errorCode ?? null) })}</Say>
      <Ways>
        <Second small onPress={onAgain} landing="again">
          {w.go}
        </Second>
      </Ways>
    </Head>
  );
}

function FromRegister({ desk, noted }: AboutProps) {
  const { locale } = useLook();
  const { kind } = desk.page;
  const w = planPageWords(locale).register;
  if (!isRegisterPlan(kind)) return null;
  return (
    <Head title={w.title}>
      <Say>{w.body}</Say>
      {noted ? null : (
        <Ways>
          <Act small href={registerHref(PLAN_REGISTER[kind])}>
            {w.go}
          </Act>
        </Ways>
      )}
    </Head>
  );
}

function opinionHead(props: AboutProps): ReactNode {
  const { review } = props.desk.page;
  if (!review) return <NoOpinion key="opinion" {...props} />;
  if (isRunning(review.status)) return <Checking key="opinion" />;
  if (review.open) {
    const only = review.status === 'failed' || review.errorCode === 'not_configured' ? <OnlyChecks key="opinion" {...props} /> : null;
    const { changes: { ask }, why } = props;
    // Another opinion is asked for in the page's menu while the points of this one are open.
    return ask.error ? <View key="opinion" style={{ rowGap: 8 }}>{only}<NotSaved error={ask.error} why={why(ask.error)} /></View> : only;
  }
  return <Settled key="opinion" {...props} />;
}

function NoOpinion({ desk, named, waits, changes: { ask }, deputy, why }: AboutProps) {
  const { locale } = useLook();
  const words = planPageWords(locale);
  const w = deputy ? words.opinion.none : words.opinion.alone;
  const lacks = planLacks(locale, planGaps(desk.page.kind, desk.content));
  const tell = useTell();
  const go = { landing: 'about', waiting: ask.isPending, onPress: () => ask.mutate(undefined, { onSuccess: () => tell(deputy ? words.told.asked : words.told.checked) }) };
  return (
    <Head title={w.title} deputy={deputy}>
      {lacks ? (
        <Words as="note" weight="600" balance={false} style={{ marginTop: 6 }}>
          {lacks}
        </Words>
      ) : null}
      <Say>{interpolate(w.body, { plan: named })}</Say>
      {/* The page has one orange action. While something here waits for an answer, that is the one. */}
      <View style={{ marginTop: 12, alignSelf: 'flex-start' }}>{waits ? <Second {...go}>{w.go}</Second> : <Go {...go}>{w.go}</Go>}</View>
      {ask.error ? <NotSaved error={ask.error} why={why(ask.error)} /> : null}
    </Head>
  );
}

function Checking() {
  const { locale } = useLook();
  const w = planPageWords(locale).opinion.running;
  return (
    <Head title={w.title} deputy landing="about">
      <Say>{w.body}</Say>
    </Head>
  );
}

/** Deputy gave none, or none could be asked for, so what stands beside the words is the app's own. */
function OnlyChecks({ desk }: AboutProps) {
  const { locale, m } = useLook();
  const w = planPageWords(locale).opinion;
  const { review } = desk.page;
  return (
    <Words as="note" tone="mute" balance={false}>
      {review?.status === 'failed' ? interpolate(w.failed, { why: runErrorText(m, review.errorCode) }) : w.onlyChecks}
    </Words>
  );
}

function Settled(props: AboutProps) {
  const { desk, changes: { ask }, deputy, why } = props;
  const { locale, m } = useLook();
  const words = planPageWords(locale);
  const w = words.opinion;
  const tell = useTell();
  const { review } = desk.page;
  const alone = review?.status === 'failed' || review?.errorCode === 'not_configured';
  return (
    <Head title={review?.total ? w.settled : w.sound} deputy landing="about">
      {alone ? <Say>{interpolate(review.status === 'failed' ? w.failed : w.onlyChecks, { why: runErrorText(m, review.errorCode) })}</Say> : review?.total ? null : <Say>{w.soundBody}</Say>}
      {review?.stale ? <Say>{w.changed}</Say> : null}
      <Ways>
        <Act small landing="ask" waiting={ask.isPending} onPress={() => ask.mutate(undefined, { onSuccess: () => tell(deputy ? words.told.asked : words.told.checked) })}>
          {w.again}
        </Act>
      </Ways>
      {ask.error ? <NotSaved error={ask.error} why={why(ask.error)} /> : null}
    </Head>
  );
}

function Approved({ desk, changes: { start }, why, onShow }: AboutProps) {
  const { locale } = useLook();
  const w = planPageWords(locale);
  const tell = useTell();
  const { page, version } = desk;
  const { kind } = page;
  const at = { locale, today: version.updatedOn };
  const draft = page.versions.find((v) => v.status === 'draft');
  const current = page.versions.find((v) => v.status === 'approved');
  const newest = Math.max(...page.versions.map((v) => v.number));
  const replaced = version.status === 'superseded';
  const starts = page.canManage && !desk.closed && !page.fromRegister && !replaced && !draft && !!page.documentId;
  return (
    <View style={{ rowGap: 24 }}>
      <Head title={w.approved.title} landing="about">
        {version.approvedOn ? <Say>{interpolate(w.approved.by, { date: slipDay(at, version.approvedOn), name: personName(locale, version.approvedBy ?? '') })}</Say> : null}
        {replaced ? <Say>{w.approved.replaced}</Say> : version.composed ? <Say>{w.approved.register}</Say> : page.canManage ? <Say>{w.approved.readers}</Say> : null}
        {!replaced && draft ? <Say>{interpolate(w.approved.newer, { number: String(draft.number) })}</Say> : null}
        <Ways>
          {replaced && current ? (
            <Second small onPress={() => onShow(draft ? current.id : undefined)}>
              {interpolate(w.approved.see, { number: String(current.number) })}
            </Second>
          ) : null}
          {!replaced && draft ? (
            <Second small onPress={() => onShow(undefined)}>
              {interpolate(w.approved.see, { number: String(draft.number) })}
            </Second>
          ) : null}
          {starts ? (
            <Second
              small
              landing="about"
              waiting={start.isPending}
              onPress={() =>
                start.mutate(undefined, {
                  onSuccess: () => {
                    tell(interpolate(w.told.started, { number: String(newest + 1) }));
                    onShow(undefined);
                  },
                })
              }
            >
              {interpolate(w.version.start, { number: String(newest + 1) })}
            </Second>
          ) : null}
          {isRegisterPlan(kind) ? (
            <Act small href={registerHref(PLAN_REGISTER[kind])}>
              {w.register.go}
            </Act>
          ) : null}
        </Ways>
        {start.error ? <NotSaved error={start.error} why={why(start.error)} /> : null}
      </Head>
      {page.changed?.length ? <ChangedSince desk={desk} /> : null}
      {page.marks.length ? <Listed title={w.approved.records} lines={[...new Set(page.marks.map((x) => planMarkNote(locale, x.name, x)))]} /> : null}
    </View>
  );
}

/** From this many the rest wait behind a press. */
const FEW = 5;

/** What the register has added, changed or taken out since the plan was approved from it. */
function ChangedSince({ desk }: Pick<AboutProps, 'desk'>) {
  const { m } = useLook();
  const w = m.registerPlans;
  return <Listed title={w.changedTitle} body={w.changedBody} lines={(desk.page.changed ?? []).map((c) => interpolate(w[c.kind], { label: isolate(c.label) }))} />;
}

function Listed({ title, body, lines }: { title: string; body?: string; lines: readonly string[] }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const rest = useRest();
  const shown = all || lines.length <= FEW + 1 ? lines : lines.slice(0, FEW);
  return (
    <View>
      <Words as="note" weight="600" heading={3}>
        {title}
      </Words>
      <View role="list" aria-label={title} style={{ marginTop: 4, rowGap: 4 }}>
        {shown.map((l) => (
          <Lands key={l} at={`line:${l}`} role="listitem">
            <Words as="note" record="whole" balance={false}>
              {l}
            </Words>
          </Lands>
        ))}
      </View>
      {shown.length < lines.length ? (
        <Ways>
          <Act small onPress={() => rest(`line:${lines[shown.length]!}`, () => setAll(true))}>
            {pluralise(locale, planPageWords(locale).more, lines.length - shown.length)}
          </Act>
        </Ways>
      ) : null}
      {body ? (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {body}
        </Words>
      ) : null}
    </View>
  );
}
