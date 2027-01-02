/**
 * A document as it was signed or sent, with what was read from it beside its own words (docs/ui/pages/paper.md section 6).
 * The sheet is the document's: nothing on it is reworded. The managers find each fact and each open point level with the
 * clause that it comes from. Whoever else may read the file reads it, and finds words in it.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { clauseNumber, contractPageWords, contractPaperWords, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { useSaidPanel } from '../../conversation/SaidOf';
import { FilePage } from '../../documents/file/FilePage';
import { OnlyItsName } from '../../documents/file/OnlyItsName';
import { Act, Acts, Done, Go, Loading, NotLoaded, Panel, Paper, Part, Quote, Tool, useInFrame, useLanding, useLook, useTell, Words, type Way } from '../../kit';
import { Clause, type ClauseNote, FindField, type Hit, OnFoot, Outline, OutlineChip, PageStart, PaperComing, PaperMore, placesOf, SheetHeading, SheetTitle, useSpots } from '../../kit/sheet';
import { usePlace } from '../../kit/parts/landing';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { whyNotTaken } from '../../lib/readErrorText';
import { refused, useTRPC } from '../../lib/trpc';
import { useManages } from '../../living/data';
import { useDocuments } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/nav';
import { useShut, useTurn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { MagnifyingGlassIcon } from '../../ui/icons';
import { isWeb } from '../../ui/web';
import { useFindClause } from '../byHand/useFindClause';
import { ChangeFact, LeaveOut } from '../facts/FactPanels';
import { useFacts } from '../facts/useFacts';
import { ClauseSources } from '../clauses';
import { canRead } from '../reading';
import { useAnswering } from '../Points';
import { quotedIn } from '../quoted';
import { useStartReading } from '../useContract';
import { calledHere, headingLine, isOpen, opensWith, partsOf, placeOf, type BesideClause, type Fact, type PaperDocument, type PartOf, type Passage } from './beside';
import { BesideLine, ClauseCard, pointsHere, type CardOf } from './ClauseCard';
import { KeepInstead } from './KeepInstead';
import { useBeside, usePaperDocument } from './usePaper';

const NOTHING_READ: BesideClause = { facts: [], points: [], settled: [], fee: null, marks: [] };
const NO_HITS: readonly Hit[] = [];

export function DocumentPage({ documentId, passage, quote }: { documentId: string; passage?: string | undefined; quote?: string | undefined }) {
  const { m } = useLook();
  const document = usePaperDocument(documentId);
  const listed = useDocuments().data?.find((d) => d.id === documentId);
  const d = document.data;
  const name = listed?.title ?? m.nav.documents;
  if (!d) return <NotHere name={name} document={document} />;
  // A file that is kept and not read has a page of its own: its preview, its versions and what is known of it.
  if (d.purpose === 'archive' || d.status === 'stored') return <FilePage id={d.id} name={name} />;
  if (d.access !== 'content') return <Unshared document={d} />;
  return d.status === 'parsed' ? <Read key={d.id} document={d} passage={passage} quote={quote} /> : <NoWords document={d} />;
}

/** The way back: a manager reads the contract from its own page, everyone else from the files. */
function useBack(kind: PaperDocument['kind'] | null): Way & { href: string } {
  const { m } = useLook();
  const manages = useManages();
  return manages && (kind === 'contract' || kind === 'annex') ? { words: m.nav.contract, href: PAGE_HREF.contract } : { words: m.nav.documents, href: PAGE_HREF.documents };
}

function NotHere({ name: whole, document }: { name: string; document: ReturnType<typeof usePaperDocument> }) {
  const back = useBack(null);
  // What it is called doesn't change under the reader's eyes when it comes.
  const name = calledHere(whole, useSession().project?.name);
  useInFrame({ name, back, wide: true, alone: true, quiet: true });
  return <PaperComing name={name} back={back} read={document} />;
}

function Unshared({ document }: { document: PaperDocument }) {
  const { m } = useLook();
  return <OnlyItsName name={document.title} state={m.documentKinds[document.kind]} back={useBack(document.kind)} />;
}

/** A file whose words aren't there: they are still being taken out of it, or can't be. */
function NoWords({ document }: { document: PaperDocument }) {
  const { locale, m, layout } = useLook();
  const w = contractPaperWords(locale);
  const back = useBack(document.kind);
  const manages = useManages();
  const [keeping, setKeeping] = useState(false);
  const turn = useTurn(keeping, setKeeping);
  const coming = document.status === 'uploaded' || document.status === 'parsing';
  const { refusalReason, refusalPages } = document;
  useInFrame({ name: document.title, back, wide: true, alone: true, quiet: true });
  const scanned = refusalReason === 'scanned';
  const keep = manages && scanned ? <Go onPress={() => setKeeping(true)}>{m.archive.keep.instead}</Go> : null;
  return (
    <Paper name={document.title} state={coming ? w.state.preparing : w.state.refused} back={back}>
      {coming ? (
        <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
      ) : (
        <>
          <Words as="title" heading={2} balance={false}>
            {document.status === 'refused' ? w.refused.title : w.refused.failed}
          </Words>
          <Words style={{ marginTop: 10 }}>
            {document.status === 'refused' && refusalReason ? m.documents.refusals[refusalReason] : m.documents.failedBody}
            {scanned && refusalPages.length ? ` ${pluralise(locale, m.documents.scannedPages, refusalPages.length, { pages: refusalPages.slice(0, 8).join(locale === 'ar' ? '، ' : ', ') })}` : null}
          </Words>
          {manages ? (
            <View style={{ marginTop: 24, gap: 8, alignItems: layout === 'phone' ? 'stretch' : 'flex-start' }}>
              <Acts>
                {keep}
                {keep ? <Act href={`${PAGE_HREF.documents}?add=${document.kind === 'contract' ? 'contract' : '1'}`}>{w.refused.other}</Act> : <Go href={`${PAGE_HREF.documents}?add=${document.kind === 'contract' ? 'contract' : '1'}`}>{w.refused.other}</Go>}
              </Acts>
            </View>
          ) : null}
        </>
      )}
      {keeping ? <KeepInstead id={document.id} version={document.version} onClose={() => turn(false)} /> : null}
    </Paper>
  );
}

/** Where a part begins: at its heading, or at the line that is it. */
const startOf = (part: PartOf) => (headingLine(part) ? part.id : `part:${part.id}`);

/** Every place where words stand in a document, in reading order: its headings and its clauses. */
function useFinding(document: PaperDocument, goTo: (key: string) => void) {
  const parts = useMemo(() => partsOf(document.passages), [document.passages]);
  const [words, setWords] = useState('');
  const [at, setAt] = useState(0);
  const found = useMemo(() => {
    const all: { key: string; hit: Hit }[] = [];
    if (!words.trim()) return all;
    const opening = opensWith(parts);
    for (const part of parts) {
      const line = headingLine(part);
      const said = part === opening || !line;
      if (part.heading && said) for (const hit of placesOf(part.heading, words)) all.push({ key: `part:${part.id}`, hit });
      for (const p of part.passages) if (p !== line || !said) for (const hit of placesOf(p.text, words)) all.push({ key: p.id, hit });
    }
    return all;
  }, [parts, words]);
  const hits = useMemo(() => {
    const by = new Map<string, Hit[]>();
    found.forEach(({ key, hit }, i) => by.set(key, [...(by.get(key) ?? []), i === at ? { ...hit, on: true } : hit]));
    return by;
  }, [found, at]);
  const move = (to: number) => {
    setAt(to);
    if (found[to]) goTo(found[to].key);
  };
  // The first place comes into sight once the words are typed, not at each letter.
  const first = found[0]?.key;
  useEffect(() => {
    if (!first) return;
    const wait = setTimeout(() => goTo(first), 250);
    return () => clearTimeout(wait);
  }, [first, words, goTo]);
  return {
    parts,
    words,
    hits,
    field: {
      value: words,
      onChange: (said: string) => {
        setWords(said);
        setAt(0);
      },
      found: found.length,
      at: at + 1,
      onMove: (by: 1 | -1) => found.length && move((at + by + found.length) % found.length),
      onClear: () => setWords(''),
    },
  };
}

/** The menu's way to the file itself, and what is said where it didn't come. */
function useOriginal(document: PaperDocument) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const w = contractPaperWords(locale).menu;
  const [lost, setLost] = useState<unknown>(null);
  // The link can still be refused, and on the web that is known only once the file is fetched.
  const ask = useMutation(trpc.projects.fileLink.mutationOptions({ meta: asksForFile, onMutate: () => setLost(null), onSuccess: (link) => openFileLink(link.path).catch(setLost), onError: (error) => setLost(error) }));
  const open = () => ask.mutate({ documentId: document.id });
  return { lost, open, ways: document.hasFile ? [{ words: document.word ? w.word : w.pdf, onPress: open }] : [] };
}

function Read({ document, passage, quote }: { document: PaperDocument; passage: string | undefined; quote: string | undefined }) {
  const { locale, layout, m } = useLook();
  const w = contractPaperWords(locale);
  const own = contractPaperWords(document.language);
  const phone = layout === 'phone';
  const { project } = useSession();
  const readOnly = !!project?.archivedOn;
  const back = useBack(document.kind);
  useInFrame({ name: document.title, back, wide: true, alone: true, quiet: true });
  const land = useLanding();
  const tell = useTell();
  const spots = useSpots();
  const { spot, goTo, reached } = spots;
  const read = useBeside(document);
  const { manages, data, beside, counts, ready } = read;
  const answered = useAnswering(read.asked);
  const facts = useFacts();
  const find = useFindClause();
  const original = useOriginal(document);
  const finding = useFinding(document, goTo);
  const talk = useSaidPanel({ type: 'source_document', id: document.id });
  const { parts } = finding;
  const [open, setOpen] = useState<{ passage: string; by: 'words' | 'step' } | null>(null);
  const turn = useTurn(open, setOpen);
  const [sheet, setSheet] = useState<{ is: 'change' | 'leave'; fact: Fact } | null>(null);
  const shutSheet = useShut(sheet, setSheet);
  const [hidden, setHidden] = useState(false);
  const [looking, setLooking] = useState(false);
  const [here, setHere] = useState<string | null>(null);

  // Reached from a clause's name elsewhere: that clause, with the words that prove the fact.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !passage) return;
    arrived.current = true;
    setTimeout(() => goTo(passage, true), 0);
  }, [passage, goTo]);
  const quoted = useMemo(() => {
    const from = quote ? document.passages.find((p) => p.id === passage) : undefined;
    const place = from ? placeOf(from.text, { quote: quote! }) : null;
    return place ? [{ ...place, on: true }] : NO_HITS;
  }, [passage, quote, document.passages]);

  const shut = () => {
    if (turn(null) && open) land(`line:${open.passage}`);
  };
  useEffect(() => {
    if (!isWeb || !open) return;
    const press = (e: KeyboardEvent) => {
      // What lies over the page closes itself first.
      if (e.key === 'Escape' && !(e.target as HTMLElement).closest('[role="dialog"], [role="menu"], input, textarea')) shut();
    };
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, [open]);

  /** The fact a panel is open on, as it stands. */
  const factNow = (fact: Fact) => read.facts?.find((f) => f.id === fact.id) ?? fact;
  const checks = (p: Passage) => (beside.get(p.id)?.facts ?? []).some((f) => isOpen(f.fact));
  const settles = (p: Passage) => pointsHere({ beside: beside.get(p.id) ?? NOTHING_READ, answered }, p.id).some((x) => !x.settled);
  /** The next clause that waits, after the one that is open. Whoever has gone to another since stays there. */
  const step = (waits: (p: Passage) => boolean, from: string | null = open?.passage ?? null) => {
    const all = document.passages;
    const start = all.findIndex((p) => p.id === from) + 1;
    const next = [...all.slice(start), ...all.slice(0, start)].find((p) => p.id !== from && waits(p)) ?? all.find(waits);
    if (!next) return shut();
    if (!turn({ passage: next.id, by: 'step' })) return;
    setHidden(false);
    goTo(next.id);
    land(`card:${next.id}`);
  };
  const go = !manages || readOnly || !data ? null : counts.toCheck ? { words: pluralise(locale, w.go.check, counts.toCheck), waits: checks } : counts.toSettle ? { words: pluralise(locale, w.go.settle, counts.toSettle), waits: settles } : null;

  const isRead = counts.confirmed + counts.toCheck + counts.toSettle + counts.settled > 0;
  const state = !manages
    ? undefined
    : isRead
      ? [
          counts.toCheck ? pluralise(locale, w.state.toCheck, counts.toCheck) : counts.confirmed ? pluralise(locale, w.state.confirmed, counts.confirmed) : null,
          counts.toSettle ? pluralise(locale, w.state.toSettle, counts.toSettle) : counts.settled ? pluralise(locale, w.state.settled, counts.settled) : null,
        ]
          .filter(Boolean)
          .join(locale === 'ar' ? '، ' : ', ')
      : data?.stage === 'reading'
        ? w.state.reading
        : data?.stage === 'unread' || data?.stage === 'failed'
          ? w.state.notRead
          : undefined;

  const noteOf = (p: Passage): ClauseNote | null => {
    const one = beside.get(p.id);
    const settledNow = answered.points.some((x) => x.settled && x.asked.of.quotes[0]?.passageId === p.id);
    if (hidden || !data || (!one && !settledNow)) return null;
    const of: CardOf = {
      passage: p,
      document,
      beside: one ?? NOTHING_READ,
      data,
      answered,
      facts,
      readOnly,
      as: 'card',
      onClose: shut,
      onChecked: () => {
        tell(w.told.confirmed);
        step(checks, p.id);
      },
      onChange: (fact) => setSheet({ is: 'change', fact }),
      onLeave: (fact) => setSheet({ is: 'leave', fact }),
    };
    const isHere = open?.passage === p.id;
    const asks = pointsHere(of, p.id).length > 0 || (one?.fee && !one.fee.confirmed);
    const known = one ? one.facts.length + one.settled.length > 0 || one.fee?.confirmed : false;
    return {
      line: <BesideLine of={of} open={isHere} onOpen={() => (isHere ? shut() : openAt(p.id))} />,
      card: <ClauseCard {...of} />,
      strip: asks ? <ClauseCard {...of} as="strip" /> : null,
      panel: known && (open?.by === 'words' || checks(p)) ? <FactPanel of={{ ...of, as: 'panel' }} /> : null,
    };
  };
  const openAt = (id: string) => {
    setOpen({ passage: id, by: 'words' });
    land(`card:${id}`);
  };

  const opening = opensWith(parts);
  // On its own page a file is called what it calls itself, where its name only adds the project to that.
  const name = opening && document.title.startsWith(opening.heading!) ? opening.heading! : document.title;
  const numbered = document.passages.some((p) => p.clauseRef !== null);
  const outlined = parts.filter((p) => p.heading && p !== opening);
  const about = numbered ? w.clauses : w.parts;
  const waitsIn = (passages: readonly Passage[]) => {
    const all = passages.map((p) => beside.get(p.id) ?? NOTHING_READ);
    const settle = all.reduce((n, b) => n + b.points.length, 0);
    const check = new Set(all.flatMap((b) => b.facts.filter((f) => isOpen(f.fact)).map((f) => f.fact.id))).size;
    return hidden ? [] : [...(check ? [pluralise(locale, w.state.toCheck, check)] : []), ...(settle ? [pluralise(locale, w.state.toSettle, settle)] : [])];
  };
  const list = outlined.map((p) => ({ id: startOf(p), words: p.heading!, waits: waitsIn(p.passages) }));
  const chip = list.length > 1 ? <OutlineChip label={about.label} words={pluralise(locale, about.count, list.length)} parts={list} onGo={goTo} /> : null;

  const findIn = document.kind === 'contract' ? w.find.contract : w.find.other;
  const field = (
    <FindField
      label={findIn}
      {...finding.field}
      focused={phone}
      onClose={
        phone
          ? () => {
              finding.field.onClear();
              setLooking(false);
              land('find');
            }
          : undefined
      }
    />
  );
  const toggles = manages && isRead ? [{ words: w.menu.facts, href: `${PAGE_HREF.documents}/review` }, { words: hidden ? w.menu.show : w.menu.hide, onPress: () => (setOpen(null), setHidden(!hidden)) }] : [];
  const menu = <PaperMore groups={[original.ways, talk.ways, toggles]} />;
  const settled = manages && ready && isRead && !go && !readOnly ? <Done words={w.done} /> : null;
  const action = go ? (
    <Go wide={phone} onPress={() => step(go.waits)}>
      {go.words}
    </Go>
  ) : null;

  const newPage = (p: Passage, before: Passage | undefined, within = false) => (before && p.page !== null && before.page !== null && p.page !== before.page ? <PageStart within={within}>{interpolate(own.page, { page: String(p.page) })}</PageStart> : null);
  const clause = (p: Passage, heading = false) => (
    <Clause
      key={p.id}
      ref={spot(p.id)}
      no={p.clauseRef}
      text={p.text}
      heading={heading}
      marks={hidden ? undefined : beside.get(p.id)?.marks}
      hits={finding.words ? (finding.hits.get(p.id) ?? NO_HITS) : passage === p.id ? quoted : NO_HITS}
      note={noteOf(p)}
      open={open?.passage === p.id}
      onOpen={() => openAt(p.id)}
      opens={(words) => interpolate(w.fact.opens, { words: isolate(words) })}
    />
  );
  const above = (hasOutline: boolean): ReactNode => {
    const notes = [document.word ? w.textOnly : null].filter(Boolean);
    const line = hasOutline ? null : (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20 }}>
        {chip}
        {!phone && layout === 'tablet' && state ? (
          <Words as="note" tone="mute">
            {state}
          </Words>
        ) : null}
      </View>
    );
    if (!original.lost && !notes.length && (hasOutline || (!chip && !state))) return null;
    return (
      <View style={{ gap: 8 }}>
        {original.lost ? (
          <View role="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
            <Words as="note" weight="600">
              {whyNotTaken(m, { failed: m.documents.downloadFailed }, 'failed', original.lost)}
            </Words>
            {refused(original.lost) ? null : (
              <Act small onPress={original.open}>
                {m.common.retry}
              </Act>
            )}
          </View>
        ) : null}
        {notes.map((n) => (
          <Words key={n} as="note" tone="mute">
            {n}
          </Words>
        ))}
        {line}
      </View>
    );
  };

  return (
    <ClauseSources>
      <Paper
        name={name}
        label={document.title}
        state={layout === 'tablet' ? undefined : state}
        back={back}
        language={document.language}
        onScroll={() => setHere(reached(list.map((p) => p.id)))}
        end={
          phone ? (
            <>
              <FindTool label={findIn} onPress={() => setLooking(true)} />
              {menu}
            </>
          ) : (
            <>
              {field}
              {menu}
              {action ?? settled ?? <StartReading data={data} readOnly={readOnly} kind={document.kind} />}
            </>
          )
        }
        outline={list.length > 1 ? <Outline label={about.label} parts={list} here={here ?? list[0]!.id} onGo={goTo} /> : undefined}
        above={above}
        footAlone={phone && looking}
        foot={phone ? looking ? <OnFoot field>{field}</OnFoot> : (action ?? (settled ? <OnFoot>{settled}</OnFoot> : <StartReading data={data} readOnly={readOnly} kind={document.kind} />)) : undefined}
      >
        <Part first note={read.failed ? { asks: true, words: <NotLoaded error={read.failed.error} onRetry={read.failed.retry} /> } : data?.stage === 'reading' && !isRead ? { at: 'title', words: <Words as="note">{w.arriving}</Words> } : undefined}>
          <SheetTitle hits={opening ? finding.hits.get(`part:${opening.id}`) : undefined}>{opening?.heading ?? document.title}</SheetTitle>
        </Part>
        {parts.map((part, i) => {
          const [first, ...rest] = part.passages;
          const before = parts[i - 1]?.passages.at(-1);
          const line = headingLine(part);
          return (
            <Fragment key={part.id}>
              {newPage(first!, before)}
              {part.heading && part !== opening && !line ? (
                <SheetHeading ref={spot(`part:${part.id}`)} hits={finding.hits.get(`part:${part.id}`)}>
                  {part.heading}
                </SheetHeading>
              ) : null}
              {/* The sheet's title says the line it opens with, which stands again only where something is said beside it. */}
              {part === opening && line && !beside.has(line.id) && passage !== line.id ? null : clause(first!, !!line && part !== opening)}
              {rest.map((p, n) => (
                <Fragment key={p.id}>
                  {newPage(p, part.passages[n], true)}
                  {clause(p)}
                </Fragment>
              ))}
            </Fragment>
          );
        })}
      </Paper>
      {sheet?.is === 'change' ? <ChangeFact key={sheet.fact.id} fact={factNow(sheet.fact)} of={facts} find={find} onClose={shutSheet} onDone={() => done(w.told.changed)} /> : null}
      {sheet?.is === 'leave' ? <LeaveOut key={sheet.fact.id} fact={factNow(sheet.fact)} of={facts} onClose={shutSheet} onDone={() => done(w.told.leftOut)} /> : null}
      {talk.panel}
    </ClauseSources>
  );

  function done(said: string) {
    tell(said);
    shutSheet();
  }
}

/** Opens the field at the foot of a phone, and takes the keyboard back once it goes. */
function FindTool({ label, onPress }: { label: string; onPress: () => void }) {
  const node = usePlace<ComponentRef<typeof View>>('find');
  return (
    <View ref={node}>
      <Tool icon={MagnifyingGlassIcon} label={label} onPress={onPress} />
    </View>
  );
}

/** Deputy hasn't read it, or stopped: the one action is to have it read. */
function StartReading({ data, readOnly, kind }: { data: ReturnType<typeof useBeside>['data']; readOnly: boolean; kind: PaperDocument['kind'] }) {
  const { locale, layout } = useLook();
  const w = contractPageWords(locale);
  const reading = useStartReading();
  if (!data || readOnly || kind !== 'contract' || (data.stage !== 'unread' && data.stage !== 'failed')) return null;
  const reads = canRead(data.state);
  return (
    <Go wide={layout === 'phone'} {...(reads ? { waiting: reading.waiting, onPress: reading.start } : { href: PAGE_HREF.contract })}>
      {!reads ? w.written.through : data.stage === 'failed' ? w.readAgain : w.startReading}
    </Go>
  );
}

/** What was read from a clause, where the page has no room beside it: the clause again, and what can be said of it. */
function FactPanel({ of }: { of: CardOf }) {
  const { locale } = useLook();
  const w = contractPaperWords(locale).fact;
  const { passage, document, beside } = of;
  const cited = beside.facts[0]?.fact.citations.find((c) => c.passageId === passage.id);
  return (
    <Panel open onClose={of.onClose} title={passage.clauseRef ? interpolate(w.from, { clause: isolate(clauseNumber(passage.clauseRef)) }) : w.fromWords}>
      <ClauseCard {...of} quote={<Quote of={quotedIn(passage.text, cited?.quote ?? '', document.language)} />} />
    </Panel>
  );
}
