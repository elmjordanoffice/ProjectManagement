/**
 * Plan → Documents → Facts (docs/ui/pages/paper.md section 6, "Moved or merged"): everything Deputy read in the project's
 * files, each fact beside the file's own words. The contract's own dates come first, on their line, and those Deputy read
 * are confirmed in one press; one whose date isn't in its quote is looked at by itself. The rest waits folded, by what it
 * is, and nobody has to finish it to go on. The managers' own page. What is still to settle stands on Contract, where this
 * page leads once every fact is checked, and each fact beside its clause in the contract itself.
 */
import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { byHandWords, contractPageWords, contractPaperWords, factsPageWords, headlines, interpolate, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Acts, BackTo, Band, Brief, Go, Heading, LargeThing, Loading, NotLoaded, NotSaved, Second, Unfolds, useInFrame, useLanding, useLook, useTell, Words, type Headline } from '../../kit';
import { useSpots } from '../../kit/sheet';
import { useTRPC } from '../../lib/trpc';
import { ManagersPage } from '../../shell/NoPage';
import { PAGE_HREF } from '../../shell/nav';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { useAddByHand, type AddingByHand } from '../byHand/useAddByHand';
import { asItWas, type Changing } from '../byHand/useByHand';
import { useFindClause } from '../byHand/useFindClause';
import { ClauseSources } from '../clauses';
import { deliverableNames } from '../deliverableNames';
import { canRead, isReading, stepWords, unwritten, whyStopped } from '../reading';
import { useContract, useStartReading, type ContractData } from '../useContract';
import { useSaysDate } from '../OpenDates';
import { namedIn, waitingOf, type OpenDate, type Written } from '../written';
import { LeftOpen, nextWords, useWritten } from '../WrittenDates';
import { WrittenLine } from '../WrittenLine';
import { datesFirst, figuresOf, lastChecked, leftOut, type Kind, type OfKind, type Part } from './byKind';
import { ChangeFact, LeaveOut } from './FactPanels';
import { KeptFact, OpenFact } from './FactRow';
import { KindFold } from './KindFold';
import { useFacts, type Fact, type Verdict } from './useFacts';

/** What was said of a fact on this visit, and, where a person had written it, what it said before that. */
interface Said {
  words: string;
  was?: Changing | undefined;
}

/** What was still to settle and to ask stood here once. It stands on Contract now, and so do the links to it. */
export default function FactsPage() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return tab === 'issues' || tab === 'questions' ? <Redirect href={PAGE_HREF.contract} /> : <Facts />;
}

function Facts() {
  const { locale, m } = useLook();
  const { name } = factsPageWords(locale);
  const way = { words: m.nav.documents, href: PAGE_HREF.documents };
  const back = <BackTo {...way} />;
  useInFrame({ name, back: way });
  const trpc = useTRPC();
  const { project } = useSession();
  const contract = useContract();
  const { manages } = contract;
  const items = useQuery(trpc.reading.items.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
  const written = useWritten(!!contract.data?.contractId);
  const adding = useAddByHand(deliverableNames(items.data ?? []));
  if (!manages) return <ManagersPage name={name} back={way} />;
  const unread = items.isError && !items.data ? items : null;
  const error = contract.failed?.error ?? unread?.error;
  // One press asks again for everything that didn't come.
  const retry = () => {
    contract.failed?.retry();
    void unread?.refetch();
  };
  if (error) return <Brief name={name} back={back} waiting top={<NotLoaded error={error} onRetry={retry} />} />;
  // The contract's own dates lead the page, so it waits for them. Where they don't come it does without.
  if (!contract.data || !items.data || (items.data.length > 0 && written.isLoading)) return <Brief name={name} back={back} waiting top={<Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 6 }]} />} />;
  return (
    <ClauseSources>
      {items.data.length ? <Checking name={name} back={back} data={contract.data} written={written.data ?? null} facts={items.data} adding={adding} /> : <Unread name={name} back={back} data={contract.data} adding={adding} />}
      {adding.panel}
    </ClauseSources>
  );
}

/** Nothing was read yet, or nothing was found: what would bring facts here, and the way to it. */
function Unread({ name, back, data, adding }: { name: string; back: ReactNode; data: ContractData; adding: AddingByHand }) {
  const { locale, m } = useLook();
  const w = contractPageWords(locale);
  const { project } = useSession();
  const reading = useStartReading();
  const { run, ai, documents } = data.state;
  const now = isReading(data.state);
  const none = data.stage === 'none' && !documents.parsed && !now;
  const stopped = run?.status === 'failed';
  const reads = canRead(data.state);
  const said = none ? null : now ? w.reading : stopped ? (unwritten(data.state) ? null : w.readFailed) : run ? factsPageWords(locale).none : ai.available ? w.notRead : m.reading.notConfigured;
  const why = stopped && !now ? whyStopped(m, run) : null;
  return (
    <Brief
      name={name}
      back={back}
      top={
        <View style={{ gap: 18 }}>
          <LargeThing says={said ? { lines: [said] } : headlines.contract.contract({ locale, today: data.dates.today })} line={why} live />
          {project?.archivedOn || now ? null : (
            <Acts>
              {none ? (
                <Go href={`${PAGE_HREF.documents}?add=contract`}>{w.add}</Go>
              ) : (
                <Go {...(reads ? { waiting: reading.waiting, onPress: reading.start } : { href: PAGE_HREF.contract })}>{!reads ? w.written.through : run ? w.readAgain : w.startReading}</Go>
              )}
              {adding.way}
            </Acts>
          )}
          {adding.said}
          {reading.error ? <NotSaved error={reading.error} /> : null}
        </View>
      }
    />
  );
}

function Checking({ name, back, data, written, facts, adding }: { name: string; back: ReactNode; data: ContractData; /** The dates in the contract's own words. Null where there is no contract, or they didn't come. */ written: Written | null; facts: readonly Fact[]; adding: AddingByHand }) {
  const { locale, layout } = useLook();
  const w = factsPageWords(locale);
  const paper = contractPaperWords(locale);
  const { project } = useSession();
  const { today } = data.dates;
  const at = { locale, today };
  const land = useLanding();
  const tell = useTell();
  const { spot, goTo } = useSpots();
  const review = useFacts();
  const { dates, rest } = datesFirst(facts);
  const left = leftOut(facts);
  const parts = [...(dates ? [dates] : []), ...rest];
  const waits = parts.reduce((n, k) => n + k.open.length, 0);
  const first = rest.find((k) => k.open.length);
  const last = waits ? null : lastChecked(facts);
  // Checking the facts settles none of the points the contract itself leaves open.
  const points = waits ? 0 : data.questions.questions.length;
  const [now, setNow] = useState<Record<string, Said>>({});
  const [panel, setPanel] = useState<{ is: 'change' | 'leave'; id: string } | null>(null);
  const [shown, setShown] = useState<ReadonlySet<Kind>>(new Set());
  const busy = isReading(data.state);
  const readOnly = !!project?.archivedOn;

  // A day in figures is said beside the fact that takes it, and one that no fact takes stands by itself.
  const figures = new Map(facts.flatMap((f) => (written && f.reviewStatus === 'proposed' ? [[f.id, figuresOf(written.open, f)] as const] : [])));
  const taken = new Set([...figures.values()].map((d) => d?.written));
  const byItself = (d: OpenDate) => !taken.has(d.written);
  const saysDay = useSaysDate();
  const find = useFindClause();
  const say = async (these: readonly Fact[], verdict: Verdict, words: string | null) => {
    const kept: string[] = these.map((f) => f.id);
    // What was said stands where the fact stood, so its words are there as soon as its state is.
    setNow((was) => (words ? { ...was, ...Object.fromEntries(these.map((f) => [f.id, { words: f.sameAs && verdict.action === 'confirm' ? byHandWords(locale).taken : words }])) } : Object.fromEntries(Object.entries(was).filter(([id]) => !kept.includes(id)))));
    const done = await review.say(these, verdict);
    if (done) tell(words ?? w.told.opened);
    return done;
  };
  const go = (kind: Kind) => {
    setShown((was) => new Set([...was, kind]));
    goTo(kind);
    land(`kind:${kind}`);
  };
  const confirmAll = async (of: OfKind<Part>) => {
    // Whoever has opened a fact since is left with it.
    if (!(await say(of.together, { action: 'confirm' }, paper.told.confirmed)) || !own()) return;
    // What is left of these is looked at by itself.
    const alone = of.open.find((f) => f.needsConfirmation);
    if (alone) return land(`fact:${alone.id}`);
    // Nobody has to go on from the dates. Within the rest, the next kind that waits comes up under the reader's hand.
    if (of.kind === 'dates') return;
    const next = rest.slice(rest.findIndex((k) => k.kind === of.kind) + 1).find((k) => k.open.length);
    if (next) go(next.kind);
    else land(`kind:${of.kind}`);
  };

  const rowOf = (fact: Fact) => ({
    fact,
    today,
    facts: review,
    readOnly,
    figures: figures.get(fact.id) ?? null,
    says: { ...saysDay, say: (date: OpenDate, on: string) => saysDay.say(date, on, `fact:${fact.id}`) },
    now: fact.reviewStatus === 'proposed' ? null : (now[fact.id]?.words ?? null),
    onBack: () => {
      const { was } = now[fact.id] ?? {};
      void say([fact], was ? { action: 'correct', ...was } : { action: 'reopen' }, null);
    },
    onConfirm: () => void say([fact], { action: 'confirm' }, paper.told.confirmed),
    onReopen: () => void say([fact], { action: 'reopen' }, null),
    onChange: () => setPanel({ is: 'change', id: fact.id }),
    // What somebody wrote themselves needs no reason to go, and can be put back where it stood.
    onLeave: () => (fact.origin === 'manual' ? void say([fact], { action: 'reject', reason: 'not_relevant' }, paper.told.leftOut) : setPanel({ is: 'leave', id: fact.id })),
  });
  const opened = panel ? facts.find((f) => f.id === panel.id) : undefined;
  const own = useShut(panel, setPanel);
  // What another fact's panel failed with is its own.
  const shut = () => own() && review.clear();
  // The panel keeps the fact by itself; what it said stands on the page as its own.
  const said = (words: string, was?: Changing) => () => {
    if (opened) setNow((before) => ({ ...before, [opened.id]: { words, was } }));
    tell(words);
    shut();
  };

  const phone = layout === 'phone';
  const days = written?.days ?? [];
  const named = written ? namedIn(written) : 0;
  const open = !!written && waitingOf(written).some(byItself);
  // It says what is in the contract, and not how much there is to do about it.
  const says: Headline = !waits
    ? headlines.contract.checked(at)
    : named
      ? headlines.contract.names(at, { n: named })
      : written?.hijri.length
        ? headlines.newProject.hijri(at)
        : written && !dates
          ? headlines.newProject.noDate(at)
          : headlines.contract.facts(at, { n: waits });
  const line = busy
    ? `${data.state.run ? stepWords(locale, data.state) : w.reading} ${data.state.stands ? w.again.keeps : contractPageWords(locale).waitFacts}`
    : waits
      ? written && named ? nextWords(locale, today, written) : undefined
      : [last ? interpolate(w.checked, { date: slipDay(at, last) }) : null, points ? pluralise(locale, w.open, points) : null].filter(Boolean).join(' ');
  const together = dates?.together ?? [];
  const next = readOnly ? null : dates && together.length ? (
    <Go wide={phone} landing="next" waiting={together.some((f) => review.busy.includes(f.id))} onPress={() => void confirmAll(dates)}>
      {pluralise(locale, w.dates.confirm, together.length)}
    </Go>
  ) : dates?.open.length ? null : first ? (
    <Go wide={phone} landing="next" onPress={() => go(first.kind)}>
      {w.start[first.kind]}
    </Go>
  ) : points ? (
    <Go wide={phone} landing="next" href={PAGE_HREF.contract}>
      {pluralise(locale, w.settle, points)}
    </Go>
  ) : null;
  const byHand = busy || readOnly ? null : adding.way;
  /** What checking is for, before anything asks for it. */
  const why = !waits ? null : dates?.open.length ? w.dates.why : dates ? w.dates.done : w.why;
  const group = (of: OfKind<Part>) => ({ of, rowOf, visited: now, busy: review.busy });
  return (
    <Brief
      name={name}
      back={back}
      top={<LargeThing says={says} line={line} live />}
      first={
        <>
          {days.length ? <WrittenLine days={days} today={today} /> : null}
          <View style={{ marginTop: days.length ? 28 : 0, gap: 18 }}>
            {why ? <Words style={{ maxWidth: 680 }}>{why}</Words> : null}
            {phone ? (
              <View style={{ gap: 8 }}>
                {next}
                <Acts>{byHand}</Acts>
              </View>
            ) : (
              <Acts>
                {next}
                {byHand}
              </Acts>
            )}
            {adding.said}
          </View>
          {dates || open ? (
            <View role="region" aria-label={w.dates.title} style={{ marginTop: phone ? 28 : 36 }}>
              <Words as="title" heading={2}>
                {w.dates.title}
              </Words>
              {written ? <LeftOpen written={written} today={today} says={readOnly ? null : saysDay} except={(d) => !byItself(d)} /> : null}
              {/* Once everything is checked, there is nothing to keep out of the way of. */}
              {dates ? <Group {...group(dates)} folds={waits > 0} /> : null}
            </View>
          ) : null}
        </>
      }
    >
      {rest.length ? (
        <Band>
          <Words as="title" heading={2}>
            {dates ? w.rest.title : w.rest.all}
          </Words>
          <View style={{ marginTop: 14 }}>
            {rest.map((of) => (
              <View key={of.kind} ref={spot(of.kind)} role="region" aria-label={w.kinds[of.kind]}>
                <KindFold
                  of={of}
                  longest={Math.max(...rest.map((k) => k.all.length))}
                  open={shown.has(of.kind)}
                  onPress={() => setShown((was) => new Set(was.has(of.kind) ? [...was].filter((k) => k !== of.kind) : [...was, of.kind]))}
                >
                  <Group {...group(of)} onAll={readOnly ? undefined : () => void confirmAll(of)} />
                </KindFold>
              </View>
            ))}
          </View>
        </Band>
      ) : null}
      {left.length ? (
        <Band>
          <Heading>{w.left.title}</Heading>
          <List>
            {left.map((f) => (
              <KeptFact key={f.id} {...rowOf(f)} />
            ))}
          </List>
        </Band>
      ) : null}
      {busy || readOnly || !data.state.run ? null : (
        <Band>
          <Again data={data} run={data.state.run} />
        </Band>
      )}
      {opened && panel?.is === 'change' ? <ChangeFact key={opened.id} fact={opened} of={review} find={find} onClose={shut} onDone={said(paper.told.changed, opened.origin === 'manual' ? asItWas(opened) : undefined)} /> : null}
      {opened && panel?.is === 'leave' ? <LeaveOut key={opened.id} fact={opened} of={review} onClose={shut} onDone={said(paper.told.leftOut)} /> : null}
    </Brief>
  );
}

function List({ id, children }: { id?: string; children: readonly ReactNode[] }) {
  const { c } = useLook();
  return (
    <View role="list" id={id} style={{ marginTop: 6 }}>
      {children.map((row, i) => (
        <View key={i} role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair }}>
          {row}
        </View>
      ))}
    </View>
  );
}

/** Facts that stand together: those that wait beside their words, then the way to confirm them together, then what is confirmed. */
function Group({ of, rowOf, visited, folds = false, busy, onAll }: {
  of: OfKind<Part>;
  rowOf: (fact: Fact) => Parameters<typeof KeptFact>[0];
  /** What was said on this visit, by fact. It stays where it stood. */
  visited: Readonly<Record<string, Said>>;
  /** What was confirmed before this visit waits folded. */
  folds?: boolean;
  busy: readonly string[];
  /** Confirms them together, where nothing else on the page does. */
  onAll?: (() => void) | undefined;
}) {
  const { locale, layout } = useLook();
  const w = factsPageWords(locale);
  const { fact } = contractPaperWords(locale);
  const list = useId();
  const [unfolded, setUnfolded] = useState(false);
  // What was said on this visit stays in its place among those that wait.
  const rows = of.all.filter((f) => f.reviewStatus === 'proposed' || visited[f.id]);
  const kept = of.kept.filter((f) => !visited[f.id]);
  const shown = !folds || unfolded;
  return (
    <View>
      {rows.length ? <List>{rows.map((f) => (f.reviewStatus === 'proposed' ? <OpenFact key={f.id} {...rowOf(f)} /> : <KeptFact key={f.id} {...rowOf(f)} />))}</List> : null}
      {onAll && of.together.length > 1 ? (
        <View style={{ marginTop: 14 }}>
          <Second wide={layout === 'phone'} waiting={busy.length > 1 && of.together.some((f) => busy.includes(f.id))} landing={`all:${of.kind}`} onPress={onAll}>
            {pluralise(locale, fact.confirmAll, of.together.length)}
          </Second>
        </View>
      ) : null}
      {kept.length ? (
        <>
          {folds ? (
            <View style={{ marginTop: 4 }}>
              <Act small opens={{ id: list, open: shown }} landing={`kept:${of.kind}`} onPress={() => setUnfolded(!unfolded)}>
                {shown ? w.hide : pluralise(locale, w.show, kept.length)}
              </Act>
            </View>
          ) : null}
          <Unfolds open={shown} id={list}>
            <List>
              {kept.map((f) => (
                <KeptFact key={f.id} {...rowOf(f)} />
              ))}
            </List>
          </Unfolds>
        </>
      ) : null}
    </View>
  );
}

/** When the files were read, or why the last reading stopped, and reading them once more: with the answers that were given since. */
function Again({ data, run }: { data: ContractData; run: NonNullable<ContractData['state']['run']> }) {
  const { locale, m } = useLook();
  const w = factsPageWords(locale).again;
  const trpc = useTRPC();
  const { project } = useSession();
  const reading = useStartReading();
  const questions = useQuery(trpc.reading.questions.queryOptions({ projectId: project!.id }));
  const answered = questions.data?.some((q) => q.status === 'answered') ?? false;
  const { stopped } = data.state;
  const { partly, readFailed } = contractPageWords(locale);
  const was =
    run.status === 'failed'
      ? [unwritten(data.state) ? null : readFailed, whyStopped(m, run)]
      : [interpolate(w.on, { date: slipDay({ locale, today: data.dates.today }, run.readOn) }), stopped ? (stopped === 'questions' ? partly.questions : partly.issues) : null];
  const reads = canRead(data.state);
  return (
    <View>
      <Heading>{w.title}</Heading>
      <Words tone="mute" style={{ marginTop: 4, maxWidth: 640 }}>
        {[...was, ...(reads ? [answered ? w.answers : null, w.keeps] : [])].filter(Boolean).join(' ')}
      </Words>
      {reads ? (
        <View style={{ marginTop: 12 }}>
          <Acts>
            <Second waiting={reading.waiting} onPress={reading.start}>
              {stopped ? partly.goOn : w.do}
            </Second>
          </Acts>
        </View>
      ) : data.state.ai.available ? null : (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {m.reading.notConfigured}
        </Words>
      )}
      {reading.error ? <NotSaved error={reading.error} /> : null}
    </View>
  );
}
