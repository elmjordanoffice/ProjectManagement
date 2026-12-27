/**
 * Plan → Documents → Facts (docs/ui/pages/paper.md section 6, "Moved or merged"): everything Deputy read in the project's
 * files, to be checked by what it is, each fact beside the file's own words. Facts of a kind are confirmed together; one
 * whose date or number isn't in its quote is looked at by itself. The managers' own page. What is still to settle stands
 * on Contract, where this page leads once every fact is checked, and each fact beside its clause in the contract itself.
 */
import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { byHandWords, contractPageWords, contractPaperWords, factsPageWords, headlines, interpolate, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Acts, BackTo, Band, Brief, Col, Cols, Go, Heading, LargeThing, Loading, NotLoaded, NotSaved, NotShared, Second, Unfolds, useInFrame, useLanding, useLook, usePage, useTell, Words, type TextNode } from '../../kit';
import { usePlace } from '../../kit/parts/landing';
import { useSpots } from '../../kit/sheet';
import { useTRPC } from '../../lib/trpc';
import { PAGE_HREF } from '../../shell/nav';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { useAddByHand, type AddingByHand } from '../byHand/useAddByHand';
import { asItWas, type Changing } from '../byHand/useByHand';
import { useFindClause } from '../byHand/useFindClause';
import { ClauseSources } from '../clauses';
import { deliverableNames } from '../deliverableNames';
import { isReading, stepWords } from '../reading';
import { useContract, useStartReading, type ContractData } from '../useContract';
import { byKind, lastChecked, leftOut, type Kind, type OfKind } from './byKind';
import { ChangeFact, LeaveOut } from './FactPanels';
import { KeptFact, OpenFact } from './FactRow';
import { KindBoard } from './KindBoard';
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
  const adding = useAddByHand(deliverableNames(items.data ?? []));
  if (!manages) return <Brief name={name} back={back} top={<NotShared back={way} />} />;
  const unread = items.isError && !items.data ? items : null;
  const error = contract.failed?.error ?? unread?.error;
  // One press asks again for everything that didn't come.
  const retry = () => {
    contract.failed?.retry();
    void unread?.refetch();
  };
  if (error) return <Brief name={name} back={back} top={<NotLoaded error={error} onRetry={retry} />} />;
  if (!contract.data || !items.data) return <Brief name={name} back={back} top={<Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 6 }]} />} />;
  return (
    <ClauseSources>
      {items.data.length ? <Checking name={name} back={back} data={contract.data} facts={items.data} adding={adding} /> : <Unread name={name} back={back} data={contract.data} adding={adding} />}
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
  const said = none ? null : now ? w.reading : stopped ? w.readFailed : run ? factsPageWords(locale).none : ai.available ? w.notRead : m.reading.notConfigured;
  const why = stopped && !now ? m.reading.errors[(run.errorCode ?? 'other') as keyof typeof m.reading.errors] : null;
  return (
    <Brief
      name={name}
      back={back}
      top={
        <View style={{ gap: 24 }}>
          {none ? <LargeThing says={headlines.contract.contract({ locale, today: data.dates.today })} /> : null}
          {said ? (
            <View aria-live="polite" style={{ gap: 8 }}>
              <Words as="title" heading={1}>
                {said}
              </Words>
              {why ? <Words tone="mute">{why}</Words> : null}
            </View>
          ) : null}
          {project?.archivedOn || now ? null : (
            <Acts>
              {none ? (
                <Go href={`${PAGE_HREF.documents}?add=contract`}>{w.add}</Go>
              ) : (
                <Go {...(ai.available ? { waiting: reading.waiting, onPress: reading.start } : { href: PAGE_HREF.contract })}>{!ai.available ? w.written.through : run ? w.readAgain : w.startReading}</Go>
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

/** What the page says, the way on, and the kinds: beside each other where there is room for both. A phone hasn't the height for every kind over the action. */
function Top({ says, goOn, more, board }: { says: ReactNode; goOn: ReactNode; more: ReactNode; board: (within: number | null) => ReactNode }) {
  const { layout, columns } = useLook();
  const { wide, width } = usePage();
  if (wide)
    return (
      <Cols>
        <Col of={6}>
          {says}
          {goOn}
          {more}
        </Col>
        <Col of={6}>{board((width - columns.gutter) / 2)}</Col>
      </Cols>
    );
  const phone = layout === 'phone';
  return (
    <>
      {says}
      {phone ? goOn : null}
      <View style={{ marginTop: phone ? 18 : 28 }}>{board(null)}</View>
      {phone ? null : goOn}
      {more}
    </>
  );
}

function Checking({ name, back, data, facts, adding }: { name: string; back: ReactNode; data: ContractData; facts: readonly Fact[]; adding: AddingByHand }) {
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
  const kinds = byKind(facts);
  const left = leftOut(facts);
  const waits = kinds.reduce((n, k) => n + k.open.length, 0);
  const first = kinds.find((k) => k.open.length);
  const last = waits ? null : lastChecked(facts);
  // Checking the facts settles none of the points the contract itself leaves open.
  const points = waits ? 0 : data.questions.questions.length;
  const [now, setNow] = useState<Record<string, Said>>({});
  const [panel, setPanel] = useState<{ is: 'change' | 'leave'; id: string } | null>(null);
  const [shown, setShown] = useState<ReadonlySet<Kind>>(new Set());
  const busy = isReading(data.state);
  const readOnly = !!project?.archivedOn;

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
    goTo(kind);
    land(`kind:${kind}`);
  };
  const confirmAll = async (of: OfKind) => {
    // Whoever has opened a fact since is left with it.
    if (!(await say(of.together, { action: 'confirm' }, paper.told.confirmed)) || !own()) return;
    // What is left of this kind is looked at by itself. Then the next kind that waits comes up under the reader's hand.
    const alone = of.open.find((f) => f.needsConfirmation);
    if (alone) return land(`fact:${alone.id}`);
    const next = kinds.slice(kinds.findIndex((k) => k.kind === of.kind) + 1).find((k) => k.open.length);
    if (next) go(next.kind);
    else land(`kind:${of.kind}`);
  };

  const rowOf = (fact: Fact) => ({
    fact,
    today,
    facts: review,
    readOnly,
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
  const next =
    first && !readOnly ? (
      <Go wide={phone} onPress={() => go(first.kind)}>
        {w.start[first.kind]}
      </Go>
    ) : points && !readOnly ? (
      <Go wide={phone} href={PAGE_HREF.contract}>
        {pluralise(locale, w.settle, points)}
      </Go>
    ) : null;
  const goOn = next ? (
    <View key="next" style={{ marginTop: phone ? 18 : 24 }}>
      {next}
    </View>
  ) : null;
  const board = (within: number | null) => (
    <KindBoard
      kinds={kinds}
      within={within}
      onOpen={(kind) => {
        setShown((was) => new Set([...was, kind]));
        go(kind);
      }}
    />
  );

  const says = (
    <>
      <LargeThing says={waits ? headlines.contract.factsByKind(at, { n: waits }) : headlines.contract.checked(at)} />
      <View aria-live="polite" style={{ marginTop: 8, maxWidth: 640 }}>
        {busy ? (
          <Words tone="mute">{`${data.state.run ? stepWords(locale, data.state) : w.reading} ${data.state.stands ? w.again.keeps : contractPageWords(locale).waitFacts}`}</Words>
        ) : !waits && (last || points) ? (
          <Words tone="mute">{[last ? interpolate(w.checked, { date: slipDay(at, last) }) : null, points ? pluralise(locale, w.open, points) : null].filter(Boolean).join(' ')}</Words>
        ) : null}
      </View>
    </>
  );
  const more = busy || readOnly ? null : (
    <View style={{ marginTop: phone ? 10 : 14, gap: 10 }}>
      <Acts>{adding.way}</Acts>
      {adding.said}
    </View>
  );

  return (
    <Brief
      name={name}
      back={back}
      top={<Top {...{ says, goOn, more, board }} />}
    >
      <Band ground="quiet">
        <View style={{ gap: phone ? 36 : 48 }}>
          {kinds.map((of) => (
            <View key={of.kind} ref={spot(of.kind)} role="region" aria-label={w.kinds[of.kind]}>
              <Group
                of={of}
                rowOf={rowOf}
                visited={now}
                // Once everything is checked, there is nothing to keep out of the way of.
                shown={!waits || shown.has(of.kind)}
                fold={waits ? () => setShown((was) => new Set(was.has(of.kind) ? [...was].filter((k) => k !== of.kind) : [...was, of.kind])) : null}
                busy={review.busy}
                onAll={readOnly ? null : () => void confirmAll(of)}
              />
            </View>
          ))}
          {left.length ? (
            <View>
              <Heading>{w.left.title}</Heading>
              <List>
                {left.map((f) => (
                  <KeptFact key={f.id} {...rowOf(f)} />
                ))}
              </List>
            </View>
          ) : null}
          {busy || readOnly ? null : <Again data={data} />}
        </View>
      </Band>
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

/** The facts of a kind: those that wait beside their words, then the way to confirm them together, then what is confirmed. */
function Group({ of, rowOf, visited, shown, fold, busy, onAll }: {
  of: OfKind;
  rowOf: (fact: Fact) => Parameters<typeof KeptFact>[0];
  /** What was said on this visit, by fact. It stays where it stood. */
  visited: Readonly<Record<string, Said>>;
  shown: boolean;
  fold: (() => void) | null;
  busy: readonly string[];
  onAll: (() => void) | null;
}) {
  const { locale, layout } = useLook();
  const w = factsPageWords(locale);
  const { fact } = contractPaperWords(locale);
  const list = useId();
  const heading = usePlace<TextNode>(`kind:${of.kind}`);
  // What was said on this visit stays in its place among those that wait.
  const rows = of.all.filter((f) => f.reviewStatus === 'proposed' || visited[f.id]);
  const kept = of.kept.filter((f) => !visited[f.id]);
  return (
    <View>
      <Words as="title" heading={2} landing ref={heading}>
        {w.kinds[of.kind]}
      </Words>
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
          {fold ? (
            <View style={{ marginTop: 4 }}>
              <Act small opens={{ id: list, open: shown }} landing={`kept:${of.kind}`} onPress={fold}>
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

/** When the files were read, and reading them once more: with the answers that were given since. */
function Again({ data }: { data: ContractData }) {
  const { locale, m } = useLook();
  const w = factsPageWords(locale).again;
  const trpc = useTRPC();
  const { project } = useSession();
  const reading = useStartReading();
  const questions = useQuery(trpc.reading.questions.queryOptions({ projectId: project!.id }));
  const answered = questions.data?.some((q) => q.status === 'answered') ?? false;
  const { run, ai, stopped } = data.state;
  const { partly } = contractPageWords(locale);
  if (!run) return null;
  return (
    <View>
      <Heading>{w.title}</Heading>
      <Words tone="mute" style={{ marginTop: 4, maxWidth: 640 }}>
        {[interpolate(w.on, { date: slipDay({ locale, today: data.dates.today }, run.readOn) }), stopped ? (stopped === 'questions' ? partly.questions : partly.issues) : null, answered ? w.answers : null, w.keeps].filter(Boolean).join(' ')}
      </Words>
      {ai.available ? (
        <View style={{ marginTop: 12 }}>
          <Acts>
            <Second waiting={reading.waiting} onPress={reading.start}>
              {stopped ? partly.goOn : w.do}
            </Second>
          </Acts>
        </View>
      ) : (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {m.reading.notConfigured}
        </Words>
      )}
      {reading.error ? <NotSaved error={reading.error} /> : null}
    </View>
  );
}
