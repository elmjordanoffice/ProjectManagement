/**
 * What is said of a plan as a whole, at the head of the column beside its sheet: that nobody has checked it yet, that
 * Deputy is at work on it, that every point is settled; and of an approved one, who approved it and what has changed since.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { isRegisterPlan, PLAN_REGISTER } from '@almodeer/domain';
import { interpolate, isolate, personName, planMarkNote, planPageWords, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Go, NotSaved, Second, useLook, useTell, Words, type TextNode } from '../kit';
import { usePlace } from '../kit/parts/landing';
import { isRunning, runErrorText } from './data';
import { registerHref } from '../registers/registerHref';
import { DeputyStone } from '../ui/DeputyStone';
import { Ways } from './PointNote';
import type { Desk, PlanChanges } from './usePlan';

export interface AboutProps {
  desk: Desk;
  /** Its name inside a sentence: "the charter". */
  named: string;
  /** Points that a person has yet to answer. */
  waits: number;
  changes: PlanChanges;
  deputy: boolean;
  why: (error: unknown) => string;
  onShow: (versionId: string | undefined) => void;
  onAgain: () => void;
}

function Head({ title, deputy = false, landing, children }: { title: string; deputy?: boolean; landing?: string; children?: ReactNode }) {
  const { scale } = useLook();
  const node = usePlace<TextNode>(landing);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 10 }}>
        {deputy ? (
          <View style={{ paddingTop: 7 * scale }}>
            <DeputyStone size={20 * Math.min(scale, 1.6)} />
          </View>
        ) : null}
        <Words as="name" heading={2} landing ref={node} style={{ flexShrink: 1 }}>
          {title}
        </Words>
      </View>
      {children}
    </View>
  );
}

const Say = ({ children }: { children: ReactNode }) => (
  <Words as="note" balance={false} style={{ marginTop: 6 }}>
    {children}
  </Words>
);

/** Nothing where nothing is to be said: the points beside the words speak for themselves. */
export function aboutPlan(props: AboutProps): ReactNode {
  const { desk } = props;
  const { page, version } = desk;
  if (version.status !== 'draft') return <Approved {...props} />;
  if (!page.canManage) return null;
  const parts = [draftingHead(props), page.fromRegister ? <FromRegister key="register" {...props} /> : null, desk.drafting ? null : opinionHead(props)].filter(Boolean);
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

function FromRegister({ desk }: AboutProps) {
  const { locale } = useLook();
  const { kind } = desk.page;
  const w = planPageWords(locale).register;
  if (!isRegisterPlan(kind)) return null;
  return (
    <Head title={w.title}>
      <Say>{w.body}</Say>
      <Ways>
        <Act small href={registerHref(PLAN_REGISTER[kind])}>
          {w.go}
        </Act>
      </Ways>
    </Head>
  );
}

function opinionHead(props: AboutProps): ReactNode {
  const { review } = props.desk.page;
  if (!review) return <NoOpinion key="opinion" {...props} />;
  if (isRunning(review.status)) return <Checking key="opinion" />;
  if (review.open) return review.status === 'failed' || review.errorCode === 'not_configured' ? <OnlyChecks key="opinion" {...props} /> : null;
  return <Settled key="opinion" {...props} />;
}

function NoOpinion({ named, waits, changes: { ask }, deputy, why }: AboutProps) {
  const { locale } = useLook();
  const words = planPageWords(locale);
  const w = deputy ? words.opinion.none : words.opinion.alone;
  const tell = useTell();
  const go = { landing: 'about', waiting: ask.isPending, onPress: () => ask.mutate(undefined, { onSuccess: () => tell(deputy ? words.told.asked : words.told.checked) }) };
  return (
    <Head title={w.title} deputy={deputy}>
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
  const { locale, m } = useLook();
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
      {page.changed?.length ? (
        <Listed title={m.registerPlans.changedTitle} body={m.registerPlans.changedBody} lines={page.changed.map((c) => interpolate(m.registerPlans[c.kind], { label: isolate(c.label) }))} />
      ) : null}
      {page.marks.length ? <Listed title={w.approved.records} lines={[...new Set(page.marks.map((x) => planMarkNote(locale, x.name, x)))]} /> : null}
    </View>
  );
}

/** From this many the rest wait behind a press. */
const FEW = 5;

function Listed({ title, body, lines }: { title: string; body?: string; lines: readonly string[] }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const shown = all || lines.length <= FEW + 1 ? lines : lines.slice(0, FEW);
  return (
    <View>
      <Words as="note" weight="600" heading={3}>
        {title}
      </Words>
      <View role="list" style={{ marginTop: 4, rowGap: 4 }}>
        {shown.map((l) => (
          <View key={l} role="listitem">
            <Words as="note" record="whole" balance={false}>
              {l}
            </Words>
          </View>
        ))}
      </View>
      {shown.length < lines.length ? (
        <Ways>
          <Act small onPress={() => setAll(true)}>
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
