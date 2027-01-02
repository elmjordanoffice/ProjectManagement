/**
 * Contract (docs/ui/pages/roles.md section 17): the points it leaves open, each settled in its place; its dates and the fee
 * they release; and the promises that still need a date. A brief, for the project manager and the co-manager.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { DueRule } from '@almodeer/domain';
import { contractPageWords, factsPageWords, firstName, headlines, interpolate, isolateName, partsWords, penaltyWords, pluralise, questionLetter, questionWords, slipDay, slipDue } from '@almodeer/i18n';
import { Terms, type OnDate } from '../drawings';
import { Act, Acts, Band, Brief, Col, Cols, Go, Heading, LargeThing, Loading, NotLoaded, NotSaved, NotShared, SourceSpot, Target, useInFrame, useLook, usePage, useTell, Words, type Headline } from '../kit';
import type { Press } from '../kit/hand';
import { useTRPC } from '../lib/trpc';
import { usePrepareOnOpen } from '../living/data';
import { useLetter } from '../matters/letter';
import { askQuestion, type AskedQuestion } from '../matters/questions';
import { useNotInSchedule } from '../plan/ContractMilestones';
import { usePlan } from '../plan/data';
import { useWaits } from '../plan/waits';
import { WaitsLine } from '../plan/WaitsList';
import { PAGE_HREF } from '../shell/nav';
import { useTurn } from '../state/goOn';
import { useSession } from '../state/session';
import { initialsOf } from '../ui';
import { lostOf } from '../ui/untilHere';
import { AfterStart } from './AfterStart';
import { useAddByHand, type AddingByHand } from './byHand/useAddByHand';
import { Clause, ClauseSources, clauseSource } from './clauses';
import { ContractViews } from './ContractViews';
import { DatePanel, DatesList, rowKey, rowsOf, SharePanel } from './Dates';
import { EventPanel } from './EventPanel';
import { FromClausePanel } from './FromClause';
import { Point, SettledPoints, useAnswering } from './Points';
import { EditRulePanel, FactRulePanel } from './RulePanel';
import { BeforePayment, SetupPanel } from './Setup';
import { milestoneOf, termsOf } from './terms';
import { PromisePanel, UndatedList, UndatedSection, useUndated } from './Undated';
import { useSaysDate } from './OpenDates';
import { KeepDates, LeftOpen, nextWords, useWritten, WrittenDates } from './WrittenDates';
import { WrittenLine } from './WrittenLine';
import { namedIn, provenBy, type Written } from './written';
import { canRead, contractAsks, isReading, stepWords, undatedCount, undatedRules, unwritten, whyStopped, type ContractStage } from './reading';
import { useContract, useRefreshContract, useSettledPoints, useStartReading, type ContractData, type FactClauses } from './useContract';

type Open =
  | { is: 'dates' | 'undated' | 'setup' | 'clause' }
  | { is: 'date'; key: string; back: boolean }
  | { is: 'share' | 'event'; id: string }
  | { is: 'promise'; id: string; back: boolean }
  | { is: 'rule'; factId: string; label: string; ruleId?: string; version?: number }
  | { is: 'edit'; rule: DueRule; version: number };

export default function ContractPage() {
  const { m, locale } = useLook();
  const w = contractPageWords(locale);
  const name = m.nav.contract;
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  useInFrame({ name, back });
  // The dates follow the Schedule and the contract's reading, and a request is composed for what the client accepted.
  usePrepareOnOpen();
  const { manages, failed, data, clauses } = useContract();
  const [through, setThrough] = useState(false);
  const turn = useTurn(through, setThrough);
  const written = useWritten(!!data?.contractId);
  const adding = useAddByHand(data?.deliverables ?? []);
  // A signed change that gives another fee opens the terms on it, whether the contract was read or not.
  const router = useRouter();
  const { change } = useLocalSearchParams<{ change?: string }>();
  const [signed, setSigned] = useState<string | null>(null);
  useEffect(() => {
    if (!change) return;
    router.setParams({ change: undefined });
    setSigned(change);
  }, [change, router]);
  if (!manages) return <Brief name={name} waiting top={<NotShared back={{ words: m.nav.spaces.plan, href: '/plan' }} />} />;
  const views = <ContractViews shown="terms" />;
  if (failed) return <Brief name={name} views={views} waiting top={<NotLoaded error={failed.error} onRetry={failed.retry} />} />;
  // They lead the page until facts do, so it waits for them. Where they don't come it does without.
  const dated = !!data && (data.stage === 'unread' || data.stage === 'reading' || data.stage === 'failed');
  if (!data || (dated && written.isLoading)) return <Brief name={name} views={views} waiting top={<Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }, { kind: 'button' }]} />} />;
  const days = written.data?.days ?? [];
  return (
    <ClauseSources>
      {data.stage !== 'read' ? (
        <NotReadYet name={name} stage={data.stage} data={data} clauses={clauses} written={written.data ?? null} lost={lostOf(written)} adding={adding} onThrough={() => setThrough(true)} />
      ) : (
        <ReadContract name={name} data={data} clauses={clauses} checked={pluralise(locale, w.checked, (data.state.counts?.confirmed ?? 0) + (data.state.counts?.corrected ?? 0))} written={written.data ?? null} adding={adding} onThrough={() => setThrough(true)} />
      )}
      {adding.panel}
      {/* It stands over either page: the first date that is kept already turns one into the other. */}
      {through && days.length ? <KeepDates days={days} today={data.dates.today} onClose={() => turn(false)} /> : null}
      {signed && data.setup.canConfirm ? <SetupPanel key={signed} setup={data.setup} noFile={!data.contractId} change={signed} onClose={() => setSigned(null)} /> : null}
    </ClauseSources>
  );
}

/** What the contract leaves open, as questions. */
function useAsked({ dates, questions, view }: ContractData): AskedQuestion[] {
  const { locale } = useLook();
  const rows = rowsOf(dates);
  const nameOf = (taskId: string) => rows.flatMap((r) => milestoneOf(r) ?? []).find((t) => t.id === taskId)?.name ?? null;
  return questions.questions.map((q) => askQuestion(locale, dates.today, q, { missing: view.missing, nameOf }));
}

/**
 * Before the facts are checked nothing rests on the contract, so the page says what comes first. From the moment its words
 * are out of the file it speaks with the contract's own dates, and what Deputy has found is there with each of its steps.
 */
function NotReadYet({ name, stage, data, clauses, written, lost, adding, onThrough }: { name: string; stage: Exclude<ContractStage, 'read'>; data: ContractData; clauses: FactClauses; written: Written | null; lost: ReactNode; adding: AddingByHand; onThrough: () => void }) {
  const { m, locale, layout } = useLook();
  const w = contractPageWords(locale);
  const { project } = useSession();
  const readOnly = !!project?.archivedOn;
  const reading = useStartReading();
  const { state } = data;
  const { counts, run } = state;
  const { today } = data.dates;
  const at = { locale, today };
  const waits = counts?.proposed ?? 0;
  const days = written?.days ?? [];
  const named = written ? namedIn(written) : 0;
  const saysDate = useSaysDate();
  const alone = !canRead(state);
  // Its own dates lead until there are facts to check. A contract that writes none is told in words alone.
  const dated = named > 0 && (stage === 'unread' || stage === 'failed' || (stage === 'reading' && !waits));
  const answered = useAnswering(useAsked(data));
  const open = answered.points.filter((p) => !p.settled || p.settled.open).length;
  const points = (stage === 'facts' || stage === 'partly') && answered.points.length > 0;
  // The points stand under the headline, so it counts them. The facts are counted where they are checked, and by the way there.
  const leads = contractAsks(stage, { points: open, proposed: waits })?.is === 'settle';
  const says: Headline | null =
    stage === 'none' ? headlines.contract.contract(at)
    : stage === 'partly' ? headlines.contract.partly(at, { n: waits + (counts?.confirmed ?? 0) + (counts?.corrected ?? 0) })
    : leads ? headlines.contract.settle(at, { n: open })
    : waits ? headlines.contract.facts(at, { n: waits })
    : dated ? headlines.contract.names(at, { n: named })
    : null;
  const why = run?.errorCode ? whyStopped(m, run) : null;
  // Deputy is at work only once it has begun: until then the file's words are being taken out of it.
  const step = run && isReading(state) ? stepWords(locale, state) : null;
  const said: Record<typeof stage, readonly (string | null)[]> = {
    none: [w.none],
    unread: [alone ? (dated ? w.written.alone : m.reading.notConfigured) : w.notRead],
    reading: [step ?? (dated ? null : w.reading), step ? w.written.leave : null],
    failed: [unwritten(state) ? null : w.readFailed, why],
    partly: [state.stopped === 'questions' ? w.partly.questions : w.partly.issues, why],
    facts: [step, leads && waits ? pluralise(locale, w.factsFirst, waits) : null, w.waitFacts],
  };
  const lines = said[stage].filter(Boolean).join(' ');
  const start = (words: string) => (
    <Go wide={layout === 'phone'} waiting={reading.waiting} onPress={reading.start}>
      {words}
    </Go>
  );
  const check = `${PAGE_HREF.documents}/review`;
  const left = days.filter((d) => !d.said).length;
  const first =
    stage === 'none' ? <Go href={`${PAGE_HREF.documents}?add=contract`}>{w.add}</Go>
    : stage === 'partly' && !alone ? start(w.partly.goOn)
    : waits ? <Go wide={layout === 'phone'} href={check}>{pluralise(locale, w.check, waits)}</Go>
    : stage === 'reading' ? null
    : !alone ? start(stage === 'failed' ? w.readAgain : w.startReading)
    : left ? <Go wide={layout === 'phone'} onPress={onThrough}>{w.written.through}</Go>
    : null;
  const read = data.contractId ? <Act href={`${PAGE_HREF.documents}/${data.contractId}`}>{w.read}</Act> : null;
  // Nobody has to wait for the file, or for Deputy, to write down what they know of it.
  const byHand = stage === 'none' || stage === 'unread' || stage === 'failed' ? adding.way : null;
  const does = (
    <View style={{ gap: 12 }}>
      {readOnly ? (
        read
      ) : layout === 'phone' ? (
        <View style={{ gap: 8 }}>
          {first}
          <Acts>
            {stage === 'partly' && !alone && waits ? <Act href={check}>{pluralise(locale, w.check, waits)}</Act> : null}
            {byHand}
            {read}
          </Acts>
        </View>
      ) : (
        <Acts>
          {first}
          {stage === 'partly' && !alone && waits ? <Act href={check}>{pluralise(locale, w.check, waits)}</Act> : null}
          {byHand}
          {read}
        </Acts>
      )}
      {reading.error ? <NotSaved error={reading.error} /> : null}
      {adding.said}
    </View>
  );
  // Words that would stand alone under the name are what the page says. What can be done is in the first tile either way.
  const alongside = !!says && !!lines;
  const ways = readOnly ? !!read : !!(first || byHand || read);
  return (
    <Brief
      name={name}
      views={<ContractViews shown="terms" />}
      top={<LargeThing says={says ?? { lines: [lines] }} line={says && dated && written ? nextWords(locale, today, written) : undefined} live />}
      first={
        alongside || ways ? (
          <>
            {alongside ? (
              <View aria-live="polite" style={{ marginBottom: 14, maxWidth: 640 }}>
                <Words>{lines}</Words>
              </View>
            ) : null}
            {does}
          </>
        ) : null
      }
    >
      {points ? (
        <Band>
          <Heading>{leads ? w.leavesOpen : (open ? headlines.contract.settle(at, { n: open }) : headlines.contract.answered(at)).lines.join(' ')}</Heading>
          <View style={{ marginTop: 12 }}>
            {answered.points.map((point, i) => (
              <Point key={point.asked.key} point={point} of={answered} data={data} clauses={clauses} readOnly={readOnly} last={i === answered.points.length - 1} level={3} />
            ))}
          </View>
        </Band>
      ) : written && (named || written.hijri.length) ? (
        <Band>
          {days.length ? (
            <View style={{ marginBottom: layout === 'phone' ? 24 : 32 }}>
              <WrittenLine days={days} today={today} />
            </View>
          ) : null}
          <WrittenDates written={written} today={today} says={readOnly ? null : saysDate} />
        </Band>
      ) : lost ? (
        <Band>{lost}</Band>
      ) : null}
      <AfterStart />
    </Brief>
  );
}

/** The letter that asks the client every point still open, written in the contract's language. */
function AskClient({ asked, data }: { asked: readonly AskedQuestion[]; data: ContractData }) {
  const { locale, layout } = useLook();
  const w = questionWords(locale).letter;
  const { project } = useSession();
  const to = data.questions.for;
  const person = to?.person?.name ?? null;
  const called = person ?? to?.partyName ?? w.client;
  const language = asked.flatMap((a) => a.of.quotes)[0]?.language ?? 'en';
  const letter = questionLetter(language, data.dates.today, person, asked.map((a) => a.words));
  const { button, panel } = useLetter(`contract:${project!.id}`, { to: { name: called, initials: initialsOf(called), side: 'client' }, language, ...letter });
  return (
    <>
      {button({ as: 'go', wide: layout === 'phone', name: person ? interpolate(w.button, { name: isolateName(locale, firstName(person)) }) : w.buttonAnyone })}
      {panel}
    </>
  );
}

/** What was settled on an earlier visit, where nothing is open. */
function WasSettled({ today, readOnly }: { today: string; readOnly: boolean }) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const tell = useTell();
  const rows = useSettledPoints();
  const reopen = useMutation(
    trpc.reading.setFinding.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(contractPageWords(locale).openAgain);
      },
    }),
  );
  if (!rows.length) return null;
  return (
    <>
      <SettledPoints
        rows={rows.map((p) => ({
          id: p.id,
          name: p.name,
          answer: p.answer,
          end: p.on ? slipDay({ locale, today }, p.on, true) : null,
          change: p.finding && !readOnly ? () => reopen.mutate({ findingId: p.finding!.id, version: p.finding!.version, status: 'open' }) : null,
        }))}
      />
      {reopen.error ? <NotSaved error={reopen.error} /> : null}
    </>
  );
}

/** What a delay costs, in the contract's own terms; its sums once the fee is confirmed. */
function IfLate({ data, clauses }: { data: ContractData; clauses: FactClauses }) {
  const { locale } = useLook();
  const { wide } = usePage();
  const w = contractPageWords(locale).late;
  const goLive = usePlan().data?.keyDate?.taskId ?? null;
  const { today } = data.dates;
  const rows = rowsOf(data.dates);
  const costs = data.view.penalties.flatMap((p) => {
    const row = p.taskId ? rows.find((r) => milestoneOf(r)?.id === p.taskId) : undefined;
    const on = row?.occurrence?.on ?? null;
    const said = penaltyWords(locale, today, p, on);
    return said ? [{ p, said, goLive: p.taskId !== null && p.taskId === goLive }] : [];
  });
  if (!costs.length) return null;
  return (
    <View style={{ paddingStart: wide ? 40 : 0 }}>
      <Heading size="name">{costs.some((c) => c.goLive) ? w.goLive : w.other}</Heading>
      <View style={{ marginTop: 14, gap: 18 }}>
        {costs.map(({ p, said }) => (
          <View key={p.id} style={{ gap: 4 }}>
            <Words>
              {said.rate}
              <Clause at={clauses(p.id, p.rateClause)} after={said.cap ? w.join : '.'} />
              {said.cap}
              {said.cap ? <Clause at={clauses(p.id, p.capClause)} after="." /> : null}
            </Words>
            <Words as="note" tone="mute" record="whole">
              {p.trigger}
            </Words>
            <Words as="note" tone="mute">
              {said.sum ?? w.noSum}
            </Words>
          </View>
        ))}
      </View>
    </View>
  );
}

/** What comes next, as the page's one orange action where nothing else is. */
const goesOn = ({ words, ...way }: Press & { words: string; waiting?: boolean }, leads: boolean, wide: boolean) =>
  leads ? (
    <Go wide={wide} {...way}>
      {words}
    </Go>
  ) : (
    <Act {...way}>{words}</Act>
  );

function ReadContract({ name, data, clauses, checked, written, adding, onThrough }: { name: string; data: ContractData; clauses: FactClauses; checked: string; /** The dates that the contract itself writes. Null where there is no contract, or they didn't come. */ written: Written | null; adding: AddingByHand; onThrough: () => void }) {
  const { locale, layout } = useLook();
  const w = contractPageWords(locale);
  const phone = layout === 'phone';
  const { project } = useSession();
  const readOnly = !!project?.archivedOn;
  const days = written?.days ?? [];
  const saysDate = useSaysDate();
  const [open, setOpen] = useState<Open | null>(null);
  const turn = useTurn(open, setOpen);
  const shut = () => turn(null);
  const { dates, view, setup, proposal, proposing, state, contractId } = data;
  /** A rule as it stands by now, for whoever changes it: somebody else may have, or have taken it off the calendar or put it back. */
  const ruleNow = (id: string): { existing?: DueRule; version?: number } => {
    const existing = Object.values(dates.groups).flat().find((r) => r.rule?.id === id)?.rule;
    const off = dates.offCalendar.find((o) => o.id === id);
    return existing ? { existing, version: dates.versions[id] } : off ? { version: off.version } : {};
  };
  const { today } = dates;
  const at = { locale, today };
  const rows = rowsOf(dates);
  const asked = useAsked(data);
  const answered = useAnswering(asked);
  const undated = useUndated(view.undated);
  const settledBefore = useSettledPoints();
  const plan = usePlan().data;
  const waits = useWaits(plan);
  const unplaced = useNotInSchedule();
  // A date that was kept is one of the contract's, whether the Schedule has it yet or not.
  const kept = unplaced.dates ?? [];
  const drawn = termsOf(dates, view, w.dates, kept);
  const rowOf = (id: string) => rows.find((r) => r.occurrence?.on && milestoneOf(r)?.id === id);
  const proofsOf = (id: string) => {
    const row = rowOf(id);
    return row ? provenBy(days, row) : [];
  };
  const keptAt = (id: string) => (kept.some((k) => k.factId === id) ? clauseSource(locale, clauses(id)) : null);
  const terms = { ...drawn, dates: drawn.dates.map((d) => ({ ...d, proven: proofsOf(d.id).length > 0 || keptAt(d.id) !== null })) };
  // A date opens the contract's own words, and one that the contract gives twice its panel, with both. One it never writes opens nothing.
  const onDate: OnDate = (date, place) => {
    const row = rowOf(date.id);
    const proofs = proofsOf(date.id);
    const source = keptAt(date.id) ?? (row && proofs.length === 1 ? clauseSource(locale, proofs[0]!.at) : null);
    const says = interpolate(w.dates.said, { date: slipDue(at, date.due, true), name: date.name });
    if (source) return <SourceSpot key={date.id} source={source} said={`${says}. ${source.label}`} style={place} />;
    if (!row || !proofs.length) return null;
    return (
      <Target key={date.id} to={{ onPress: () => setOpen({ is: 'date', key: rowKey(row), back: false }) }} aria-label={says} style={[{ borderRadius: 6 }, place]}>
        {null}
      </Target>
    );
  };
  // The rhythm of the reports is still a question, so the promises that wait for it say so.
  const rhythm = asked.some((q) => q.by === 'rhythm');
  const check = undatedRules(dates);
  const undatedNow = undatedCount(view, dates);
  const twice = rows.filter(({ occurrence: o }) => (o?.candidates?.length ?? 0) > 1 && !o!.mark && !o!.delivered).length;
  // Only a reading that looked for what the contract contradicts or leaves out can say that nothing is open in it.
  const unlooked = !contractId ? w.noFile : !state.stands ? w.byHand : state.stopped ? w.partly[state.stopped === 'questions' ? 'questions' : 'issues'] : null;
  const facts = (state.counts?.confirmed ?? 0) + (state.counts?.corrected ?? 0);
  const says = asked.length
    ? headlines.contract.settle(at, { n: asked.length })
    : !state.stands || !contractId
      ? headlines.contract.kept(at, { n: facts })
      : state.stopped
        ? headlines.contract.partly(at, { n: facts })
        : answered.points.length
          ? headlines.contract.answered(at)
          : headlines.contract.clear(at);
  const now = isReading(state) ? (state.run ? `${stepWords(locale, state)} ${factsPageWords(locale).again.keeps}` : null) : unlooked;

  const read = contractId ? <Act href={`${PAGE_HREF.documents}/${contractId}`}>{w.read}</Act> : null;
  const ask = asked.length && !readOnly ? <AskClient asked={asked} data={data} /> : null;
  const reading = useStartReading();
  const rest = state.stands ? 0 : days.filter((d) => !d.said).length;
  const place = { words: pluralise(locale, w.dates.place, kept.length), onPress: unplaced.add };
  const onward: (Press & { words: string; waiting?: boolean }) | null =
    readOnly || isReading(state) ? null
    : unlooked && !contractId ? { words: w.add, href: `${PAGE_HREF.documents}?add=contract` }
    : unlooked && canRead(state) ? { words: state.stopped ? w.partly.goOn : w.startReading, onPress: reading.start, waiting: reading.waiting }
    : unlooked && rest ? { words: pluralise(locale, w.written.rest, rest), onPress: onThrough }
    : kept.length ? place
    : null;
  // What the page asks for first is the one orange action; the rest of the reading leads only where nothing waits for an answer.
  const goOn = onward ? goesOn(onward, !ask, phone) : null;
  const byHand = readOnly ? null : adding.way;
  const listed = rows.length + kept.length + view.shares.length + dates.offCalendar.length > 0;
  const above = answered.points.length + settledBefore.length > 0;
  const actions = (
    <View style={{ marginTop: (phone && asked.length) || !above ? 0 : phone ? 20 : 24 }}>
      {phone ? (
        <View style={{ gap: 8 }}>
          {ask}
          {goOn}
          <Acts>
            {byHand}
            {read}
          </Acts>
        </View>
      ) : (
        <Acts>
          {ask}
          {goOn}
          {byHand}
          {read}
        </Acts>
      )}
      {reading.error ? <NotSaved error={reading.error} /> : null}
      {adding.said ? <View style={{ marginTop: 14 }}>{adding.said}</View> : null}
    </View>
  );
  const points = answered.points.length ? (
    <View style={{ marginTop: phone && asked.length ? 24 : 0 }}>
      {answered.points.map((point, i) => (
        <Point key={point.asked.key} point={point} of={answered} data={data} clauses={clauses} readOnly={readOnly} last={i === answered.points.length - 1} />
      ))}
    </View>
  ) : (
    <WasSettled today={today} readOnly={readOnly} />
  );
  const row = open?.is === 'date' ? rows.concat(check).find((r) => rowKey(r) === open.key) : undefined;
  const share = open?.is === 'share' || open?.is === 'event' ? view.shares.find((s) => s.id === open.id) : undefined;
  const promise = open?.is === 'promise' ? undated.promises.find((p) => p.id === open.id) : undefined;
  const fromList = (is: 'dates' | 'undated', back: boolean) => (taken?: boolean) => turn(back && !taken ? { is } : null);
  const documentIdOf = (passageId: string) => {
    for (const s of view.shares) {
      const clause = clauses(s.id);
      if (clause?.passageId === passageId) return clause.documentId;
    }
    return contractId;
  };

  return (
    <Brief
      name={name}
      views={<ContractViews shown="terms" />}
      // What was kept by hand was not read, and the largest words count it already.
      beside={state.stands && contractId ? checked : undefined}
      top={<LargeThing says={says} line={now} live />}
      first={
        !above && readOnly && !read ? null : phone && asked.length ? (
          <>
            {actions}
            {points}
          </>
        ) : (
          <>
            {points}
            {actions}
          </>
        )
      }
    >
      {written ? <LeftOpen written={written} today={today} says={readOnly ? null : saysDate} band /> : null}
      <Band>
        <Heading end={listed ? <Act onPress={() => setOpen({ is: 'dates' })}>{partsWords(locale).asList}</Act> : undefined}>{terms.shares.length ? w.dates.title : w.dates.alone}</Heading>
        <View style={{ marginTop: phone ? 18 : 28 }}>{terms.dates.length + terms.shares.length ? <Terms today={today} dates={terms.dates} shares={terms.shares} onDate={onDate} /> : unplaced.dates ? <Words tone="mute">{w.dates.empty}</Words> : <Loading blocks={[{ kind: 'rows', count: 2 }]} />}</View>
        {kept.length && !readOnly ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, marginTop: phone ? 14 : 12 }}>
            <Words as="note">{pluralise(locale, w.dates.notPlaced, kept.length)}</Words>
            {onward?.onPress === unplaced.add ? null : (
              <Act small onPress={unplaced.add}>
                {place.words}
              </Act>
            )}
          </View>
        ) : null}
        {terms.rest > 0 ? (
          <View style={{ marginTop: 12 }}>
            <Act small onPress={() => setOpen({ is: 'dates' })}>
              {pluralise(locale, w.dates.more, terms.rest)}
            </Act>
          </View>
        ) : null}
        {plan && waits.length ? (
          <View style={{ marginTop: phone ? 18 : 14 }}>
            <WaitsLine plan={plan} />
          </View>
        ) : null}
        <View style={{ marginTop: phone ? 36 : 26 }}>
          <Cols apart={36}>
            <Col of={7}>
              <Heading size="name">{setup.setup ? w.before.titleOnce : w.before.title}</Heading>
              {!proposing ? (
                <BeforePayment setup={setup} noFile={!contractId} readOnly={readOnly} proposal={proposal} documentIdOf={documentIdOf} onChoose={() => setOpen({ is: 'setup' })} />
              ) : proposing.error ? (
                <NotLoaded error={proposing.error} onRetry={proposing.retry} />
              ) : (
                // As tall as what comes, so what is below it stays where it is.
                <View style={{ marginTop: 24 }}>
                  <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 2 }, { kind: 'button' }]} />
                </View>
              )}
            </Col>
            <Col of={5}>
              <IfLate data={data} clauses={clauses} />
            </Col>
          </Cols>
        </View>
      </Band>
      <Band>
        <Heading
          end={
            phone ? undefined : (
              <>
                {readOnly ? null : <Act onPress={() => setOpen({ is: 'clause' })}>{w.undated.fromClause}</Act>}
                <Act href={`${PAGE_HREF.documents}/review`}>{pluralise(locale, w.undated.facts, facts)}</Act>
              </>
            )
          }
        >
          {undatedNow ? pluralise(locale, w.undated.title, undatedNow) : twice ? pluralise(locale, w.undated.twice, twice) : w.undated.none}
        </Heading>
        <View style={{ marginTop: phone ? 14 : 22 }}>
          <UndatedSection
            of={undated}
            check={check}
            today={today}
            rhythm={rhythm}
            readOnly={readOnly}
            clauses={clauses}
            onOpen={(id) => setOpen({ is: 'promise', id, back: false })}
            onCheck={(key) => setOpen({ is: 'date', key, back: false })}
            onList={() => setOpen({ is: 'undated' })}
          />
        </View>
        {phone ? (
          <View style={{ marginTop: 20 }}>
            <Acts>
              {readOnly ? null : <Act onPress={() => setOpen({ is: 'clause' })}>{w.undated.fromClause}</Act>}
              <Act href={`${PAGE_HREF.documents}/review`}>{pluralise(locale, w.undated.facts, facts)}</Act>
            </Acts>
          </View>
        ) : null}
      </Band>
      <AfterStart />

      {unplaced.panel}
      {open?.is === 'dates' ? (
        <DatesList
          waits={waits}
          view={dates}
          kept={kept}
          shares={view.shares}
          readOnly={readOnly}
          onRow={(key) => setOpen({ is: 'date', key, back: true })}
          onShare={(id) => setOpen({ is: 'share', id })}
          onPut={(o) => o.factId && setOpen({ is: 'rule', factId: o.factId, label: o.label, ruleId: o.id, version: o.version })}
          onClose={shut}
        />
      ) : null}
      {open?.is === 'undated' ? <UndatedList promises={undated.promises} rhythm={rhythm} today={today} onOpen={(id) => setOpen({ is: 'promise', id, back: true })} onClose={shut} /> : null}
      {open?.is === 'date' && row ? (
        <DatePanel waits={waits.find((one) => one.taskId === milestoneOf(row)?.id)} key={open.key} row={row} view={dates} clauses={clauses} proofs={provenBy(days, row)} readOnly={readOnly} onEdit={() => row.rule && setOpen({ is: 'edit', rule: row.rule, version: dates.versions[row.rule.id]! })} onClose={fromList('dates', open.back)} />
      ) : null}
      {open?.is === 'share' && share ? <SharePanel key={share.id} share={share} view={dates} clauses={clauses} readOnly={readOnly} onPrepare={() => setOpen({ is: 'event', id: share.id })} onClose={fromList('dates', true)} /> : null}
      {open?.is === 'event' && share ? <EventPanel key={share.id} factId={share.id} label={share.trigger} signed={share.signed} today={today} onClose={shut} /> : null}
      {open?.is === 'promise' && promise ? (
        <PromisePanel
          key={promise.id}
          promise={promise}
          rhythm={rhythm}
          readOnly={readOnly}
          canKeepOff={dates.isProjectManager}
          clauses={clauses}
          onSetRule={() => setOpen({ is: 'rule', factId: promise.id, label: promise.label })}
          onClose={fromList('undated', open.back)}
        />
      ) : null}
      {open?.is === 'rule' ? <FactRulePanel key={open.ruleId ?? open.factId} factId={open.factId} label={open.label} ruleId={open.ruleId} version={open.version} {...(open.ruleId ? ruleNow(open.ruleId) : {})} onClose={shut} /> : null}
      {open?.is === 'edit' ? <EditRulePanel key={open.rule.id} rule={ruleNow(open.rule.id).existing ?? open.rule} version={ruleNow(open.rule.id).version ?? open.version} onClose={shut} /> : null}
      {open?.is === 'setup' ? <SetupPanel setup={setup} noFile={!contractId} change={null} onClose={shut} /> : null}
      {open?.is === 'clause' ? <FromClausePanel onClose={shut} /> : null}
    </Brief>
  );
}
