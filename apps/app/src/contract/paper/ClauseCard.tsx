/**
 * What opens beside a clause: a point with the ways to settle it, and the facts read from its words, each to be confirmed,
 * changed or left out. The same card lies over the column on a desktop, stands under the clause on a tablet and a phone
 * while it asks, and is a panel there for a fact.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  byHandWords,
  clauseLine,
  contractPageWords,
  contractPaperWords,
  factLine,
  feeLine,
  firstName,
  formatDate,
  handSaid,
  interpolate,
  isolate,
  isolateName,
  madeWords,
  ofHundred,
  paperWords,
  pluralise,
  pointLine,
  pointWhy,
  questionLetter,
  questionWords,
  type LineSaid,
} from '@almodeer/i18n';
import { itemTitle } from '@almodeer/domain';
import { Act, Acts, Field, Go, Menu, NotSaved, Panel, Row, Rows, Second, Target, Tool, useLook, useTell, Words, type TargetNode, type TextNode } from '../../kit';
import { Heard } from '../../kit/Heard';
import { Round } from '../../kit/parts/Choosing';
import { usePlace } from '../../kit/parts/landing';
import { ofThisPress } from '../../lib/fromPanel';
import { useTRPC } from '../../lib/trpc';
import { useLetter } from '../../matters/letter';
import type { AskedQuestion } from '../../matters/questions';
import { fieldRows } from '../../screens/reading/fields';
import { PAGE_HREF } from '../../shell/nav';
import { useGoOn, useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { Stone } from '../../drawings/marks';
import { Icon, initialsOf } from '../../ui';
import { DotsThreeIcon, WarningIcon, XIcon } from '../../ui/icons';
import { asItem } from '../facts/FactPanels';
import type { Facts } from '../facts/useFacts';
import { wasRead } from '../facts/wasRead';
import { AnswerWays, WriteAnswer, type Answered } from '../Points';
import { milestoneOf } from '../terms';
import { useRefreshContract, type ContractData, type SettledPoint } from '../useContract';
import { isOpen, pointHere, type BesideClause, type Fact, type FactHere, type Passage, type PaperDocument } from './beside';

export interface CardOf {
  passage: Passage;
  document: PaperDocument;
  beside: BesideClause;
  data: ContractData;
  answered: Answered;
  facts: Facts;
  readOnly: boolean;
  /** Where it stands: over the column, under its clause, or in a panel that has its own title and close. */
  as: 'card' | 'strip' | 'panel';
  onClose: () => void;
  /** On a phone the panel lies over the clause, so it says its words again. */
  quote?: ReactNode;
  /** Goes to the next clause that waits, once this one has nothing left to check. */
  onChecked: () => void;
  onChange: (fact: Fact) => void;
  onLeave: (fact: Fact) => void;
}

type Point = Answered['points'][number];

/** The clause's number before its line, in a column of its own. */
const NUMBER = 42;

/** The points of this clause, with those answered on this visit. */
export const pointsHere = ({ beside, answered }: Pick<CardOf, 'beside' | 'answered'>, passageId: string): Point[] =>
  answered.points.filter((p) => beside.points.some((a) => a.key === p.asked.key) || (p.settled && p.asked.of.quotes[0]?.passageId === passageId));

/** Everything a clause's one line says. A point goes before the facts: it is what waits. */
export function useLine(of: Pick<CardOf, 'passage' | 'document' | 'beside' | 'data' | 'answered'>): (LineSaid & { waits: 'settle' | 'check' | null }) | null {
  const { locale } = useLook();
  const { passage, document, beside, data } = of;
  const { today } = data.dates;
  const points = pointsHere(of, passage.id);
  const open = points.find((p) => !p.settled || p.settled.open);
  if (open) {
    const said = pointLine(locale, today, pointHere(open.asked, passage, document.title));
    return { value: said ?? open.asked.says.short, rest: null, waits: 'settle' };
  }
  const toCheck = beside.facts.filter((f) => isOpen(f.fact));
  if (toCheck.length) return { ...clauseLine(locale, today, toCheck.map((f) => f.said)), waits: 'check' };
  const answered = points.find((p) => p.settled);
  if (answered) return { value: answered.settled!.words, rest: null, waits: null };
  if (beside.settled.length) return { value: beside.settled[0]!.answer || beside.settled[0]!.name, rest: null, waits: null };
  if (beside.facts.length) return { ...clauseLine(locale, today, beside.facts.map((f) => f.said)), waits: null };
  return beside.fee ? { ...feeLine(locale, beside.fee.sum, beside.fee.confirmed), waits: null } : null;
}

/** The card's first line: the clause's number, what it is about, and its close. */
function Head({ of, children, title }: { of: CardOf; children: ReactNode; title: string }) {
  const { locale, scale } = useLook();
  const node = usePlace<TextNode>(`card:${of.passage.id}`);
  const w = paperWords(locale);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {of.as === 'card' && of.passage.clauseRef ? (
        <View style={{ width: NUMBER * scale }}>
          <Words as="note" weight="500" tone="mute" piece figures>
            {of.passage.clauseRef}
          </Words>
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="note" heading={3} landing ref={node} balance={false} weight="400">
          {children}
        </Words>
      </View>
      {of.as === 'card' ? (
        <View style={{ marginTop: -12, marginBottom: -12, marginEnd: -12 }}>
          <Round icon={XIcon} label={`${w.close}: ${title}`} onPress={of.onClose} size={14} />
        </View>
      ) : null}
    </View>
  );
}

export function ClauseCard(of: CardOf) {
  const { locale } = useLook();
  const { beside, passage } = of;
  const points = pointsHere(of, passage.id);
  // Where there is no column, what asks stands open under the clause, and the rest is in a panel that its words open.
  const strip = of.as === 'strip';
  const asks = of.as !== 'panel';
  if (strip) {
    return (
      <View style={{ gap: 18 }}>
        {points.map((p) => (
          <PointPart key={p.asked.key} of={of} point={p} />
        ))}
        {beside.fee && !beside.fee.confirmed ? <FeeStrip sum={beside.fee.sum} /> : null}
      </View>
    );
  }
  const alone = !(asks && points.length) && !beside.settled.length;
  const parts: ReactNode[] = [
    ...(asks ? points : []).map((p) => <PointPart key={p.asked.key} of={of} point={p} />),
    ...beside.settled.filter((s) => !points.some((p) => p.asked.key.endsWith(s.id))).map((s) => <SettledPart key={s.id} of={of} settled={s} />),
    beside.facts.length ? <FactsPart key="facts" of={of} alone={alone} /> : null,
    beside.fee ? <FeePart key="fee" of={of} alone={alone && !beside.facts.length} said={feeLine(locale, beside.fee.sum, beside.fee.confirmed)} confirmed={beside.fee.confirmed} /> : null,
  ].filter(Boolean);
  return (
    <View style={{ gap: 14 }}>
      {of.as === 'panel' && !(alone && beside.facts.length === 1) ? of.quote : null}
      {parts}
    </View>
  );
}

function PointPart({ of, point }: { of: CardOf; point: Point }) {
  const { c, locale, layout } = useLook();
  const { passage, document, data, answered, readOnly } = of;
  const w = contractPaperWords(locale).point;
  const { today } = data.dates;
  const { asked, settled } = point;
  const here = pointHere(asked, passage, document.title);
  const title = pointLine(locale, today, here) ?? asked.says.title;
  const share = asked.of.dated ? data.view.shares.find((s) => s.taskId === asked.of.dated!.taskId) : undefined;
  const why = [pointWhy(locale, today, here) ?? asked.says.why, share?.percentage ? interpolate(questionWords(locale).why.rests, { percent: ofHundred(locale, share.percentage) }) : null].filter((s) => s !== null);
  const record = asked.says.record;
  const across = of.as === 'strip' && layout === 'tablet';
  return (
    <View style={{ gap: 10 }}>
      <Head of={of} title={title}>
        {record ? (
          <Words weight="600" style={{ color: c.ink }}>
            {title}
          </Words>
        ) : (
          <Words weight="600">{title}</Words>
        )}
      </Head>
      <View style={across ? { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, rowGap: 10 } : { gap: 10 }}>
        {settled && !settled.open ? null : (
          <View style={[{ marginTop: -8 }, across ? { flexGrow: 1, flexShrink: 1, flexBasis: 260 } : null]}>
            {why.map((line, i) => (
              <Words key={i} as="note" tone={of.as === 'card' ? 'ink' : 'mute'} record={record && i === 0 ? 'whole' : undefined}>
                {line}
              </Words>
            ))}
          </View>
        )}
        <View style={across ? { flexGrow: 1, flexShrink: 1, flexBasis: 280, maxWidth: 380 } : null}>
          <AnswerWays
            point={point}
            of={answered}
            readOnly={readOnly}
            small
            beside={
              settled ? null : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, ...(of.as === 'card' ? { flexGrow: 1, justifyContent: 'space-between' } : null) }}>
                  <AskOne asked={asked} data={data} language={document.language} />
                  <MoreWays of={of} asked={asked} said={`${w.more}: ${title}`} />
                </View>
              )
            }
          />
        </View>
      </View>
    </View>
  );
}

/** A letter to the client that asks this one point. */
function AskOne({ asked, data, language }: { asked: AskedQuestion; data: ContractData; language: 'en' | 'ar' }) {
  const { locale } = useLook();
  const { project } = useSession();
  const w = questionWords(locale).letter;
  const { ask } = contractPaperWords(locale).point;
  const person = data.questions.for?.person?.name ?? null;
  const called = person ?? data.questions.for?.partyName ?? w.client;
  const letter = questionLetter(language, data.dates.today, person, [asked.words]);
  const { button, panel } = useLetter(`contract:${project!.id}:${asked.key}`, { to: { name: called, initials: initialsOf(called), side: 'client' }, language, ...letter });
  return (
    <>
      {button({ as: 'act', small: true, name: person ? interpolate(ask[asked.answers.length ? 'which' : asked.by === 'file' ? 'file' : 'any'], { name: isolateName(locale, firstName(person)) }) : ask.anyone })}
      {panel}
    </>
  );
}

/** What else can be done with a point: an answer in one's own words, a decision, or nothing. */
function MoreWays({ of, asked, said }: { of: CardOf; asked: AskedQuestion; said: string }) {
  const { locale } = useLook();
  const { project } = useSession();
  const w = contractPaperWords(locale).point;
  const trpc = useTRPC();
  const router = useRouter();
  const atPress = useGoOn();
  const refresh = useRefreshContract();
  const [open, setOpen] = useState<'write' | 'aside' | null>(null);
  const shut = useShut(open, setOpen);
  const finding = asked.of.findings[0];
  const decide = useMutation(trpc.decisions.fromIssue.mutationOptions({ onMutate: atPress, onSuccess: ({ id }, _given, goOn) => goOn(() => router.push(`${PAGE_HREF.decisions}/${id}`), madeWords(locale).decision) }));
  const { answered } = of;
  const writes = asked.answers.length > 0 || asked.by === 'file';
  return (
    <>
      <Menu
        label={said}
        button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={said} opens={opens} onPress={onPress} />}
        groups={[
          [...(writes ? [{ words: questionWords(locale).write, onPress: () => setOpen('write') }] : []), ...(finding ? [{ words: w.decide, onPress: () => decide.mutate({ projectId: project!.id, language: locale, findingId: finding.id }) }] : [])],
          [{ words: w.aside, onPress: () => setOpen('aside') }],
        ]}
      />
      {decide.error ? <NotSaved error={decide.error} /> : null}
      {open === 'write' ? (
        <WriteAnswer
          asked={asked}
          saving={answered.saving === asked.key}
          failed={answered.failed?.key === asked.key ? answered.failed.error : null}
          onClose={shut}
          onRecord={(words, fromClient, sent) => answered.answer(asked, { words, fromClient, sent })}
        />
      ) : null}
      {open === 'aside' ? <Aside asked={asked} onClose={shut} onDone={() => void refresh()} /> : null}
    </>
  );
}

/** Setting a point aside says why, because every page stops asking it. */
function Aside({ asked, onClose, onDone }: { asked: AskedQuestion; onClose: () => void; onDone: () => void }) {
  const { locale } = useLook();
  const w = contractPaperWords(locale).point;
  const trpc = useTRPC();
  const tell = useTell();
  const [why, setWhy] = useState('');
  const setFinding = useMutation(trpc.reading.setFinding.mutationOptions());
  const setQuestion = useMutation(trpc.reading.setQuestion.mutationOptions());
  const save = async () => {
    const own = ofThisPress();
    const { question, findings } = asked.of;
    for (const f of findings) await own.sends(() => setFinding.mutateAsync({ findingId: f.id, version: f.version, status: 'dismissed', note: why.trim() }));
    if (question) await own.sends(() => setQuestion.mutateAsync({ questionId: question.id, version: question.version, status: 'dismissed' }));
    tell(w.asideDone);
    onClose();
    onDone();
  };
  const error = setFinding.error ?? setQuestion.error;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.asideTitle}
      foot={
        <>
          {error ? <NotSaved error={error} /> : null}
          <Acts>
            <Go waiting={setFinding.isPending || setQuestion.isPending} onPress={() => void save().catch(() => undefined)}>
              {w.asideDo}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Words weight="600" record="whole">
          {asked.says.title}
        </Words>
        <Field label={contractPaperWords(locale).change.why} help={w.asideHelp} kind="lines" value={why} onChange={setWhy} focused />
      </View>
    </Panel>
  );
}

function SettledPart({ of, settled }: { of: CardOf; settled: SettledPoint }) {
  const { locale } = useLook();
  const w = contractPaperWords(locale).point;
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const tell = useTell();
  const reopen = useMutation(
    trpc.reading.setFinding.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(contractPageWords(locale).openAgain);
      },
    }),
  );
  return (
    <View style={{ gap: 4 }}>
      <Head of={of} title={settled.name}>
        <Words weight="600">{settled.name}</Words>
      </Head>
      <Words as="note" record="whole">
        {settled.answer || w.asideDone}
      </Words>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Words as="note" tone="mute">
          {w.settled}
        </Words>
        {settled.finding && !of.readOnly ? (
          <Act small waiting={reopen.isPending} onPress={() => reopen.mutate({ findingId: settled.finding!.id, version: settled.finding!.version, status: 'open' })}>
            {w.openAgain}
          </Act>
        ) : null}
      </View>
      {reopen.error ? <NotSaved error={reopen.error} /> : null}
    </View>
  );
}

/** The fee under its clause, for as long as nobody has confirmed it. */
function FeeStrip({ sum }: { sum: string }) {
  const { locale } = useLook();
  const w = contractPaperWords(locale).fact;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 28, rowGap: 6 }}>
      <View style={{ flexShrink: 1 }}>
        <Words as="note" weight="600" heading={3}>
          {feeLine(locale, sum, false).value} {feeLine(locale, sum, false).rest}
        </Words>
        <Words as="note" tone="mute">
          {w.feeWhy}
        </Words>
      </View>
      <Act small href={PAGE_HREF.contract}>
        {w.feeGo}
      </Act>
    </View>
  );
}

function FeePart({ of, alone, said, confirmed }: { of: CardOf; alone: boolean; said: LineSaid; confirmed: boolean }) {
  const { locale } = useLook();
  const w = contractPaperWords(locale).fact;
  const line = (
    <>
      <Words weight="600">{said.value}</Words>
      <Words tone="mute">{` ${said.rest}`}</Words>
    </>
  );
  return (
    <View style={{ gap: 4 }}>
      {alone ? <Head of={of} title={said.value}>{line}</Head> : <Words as="note">{line}</Words>}
      {confirmed ? null : <Words as="note">{w.feeWhy}</Words>}
      {confirmed ? null : (
        <Act small href={PAGE_HREF.contract}>
          {w.feeGo}
        </Act>
      )}
    </View>
  );
}

/** Where a confirmed fact is used now, by what the server has already worked out from it. */
function usedIn({ data }: CardOf, fact: Fact): 'schedule' | 'contract' | null {
  if (isOpen(fact)) return null;
  const { date, dueDate } = fact.fields as { date?: string | null; dueDate?: string | null };
  const on = date ?? dueDate;
  const rows = Object.values(data.dates.groups).flat();
  if ((fact.kind === 'milestone' || fact.kind === 'deliverable') && on && rows.some((r) => milestoneOf(r) && r.occurrence && (r.occurrence.on === on || r.occurrence.candidates?.some((x) => x.date === on)))) return 'schedule';
  const { shares, penalties, undated } = data.view;
  return [...shares, ...penalties, ...undated].some((x) => x.id === fact.id) ? 'contract' : null;
}

function FactsPart({ of, alone }: { of: CardOf; alone: boolean }) {
  const { c, locale } = useLook();
  const { beside, data, facts, passage, readOnly } = of;
  const w = contractPaperWords(locale).fact;
  const { today } = data.dates;
  const tell = useTell();
  const all = beside.facts;
  const toCheck = all.filter((f) => isOpen(f.fact)).map((f) => f.fact);
  const [picked, setPicked] = useState<string | null>(null);
  // Beside a point that waits, a fact gives way: one row, which opens.
  const one = alone && all.length === 1 ? all[0]! : null;
  const line = one ? factLine(locale, today, one.said) : clauseLine(locale, today, all.map((f) => f.said));
  const said = (l: LineSaid) => (
    <>
      <Words weight="600">{l.value}</Words>
      {l.rest ? <Words tone="mute">{` ${l.rest}`}</Words> : null}
    </>
  );
  const keep = async (these: readonly Fact[]) => {
    const left = toCheck.length - these.length;
    if (!(await facts.say(these, { action: 'confirm' }))) return;
    if (left) tell(contractPaperWords(locale).told.confirmed);
    else of.onChecked();
  };
  return (
    <View style={{ gap: 8, ...(alone ? null : { borderTopWidth: 1, borderColor: c.hair, paddingTop: 12 }) }}>
      {alone && of.as !== 'panel' ? <Head of={of} title={line.value}>{said(line)}</Head> : one ? (
        <View style={{ gap: 14, marginBottom: 6 }}>
          <View style={{ gap: 2 }}>
            <Words as="title" balance={false}>
              {line.value}
            </Words>
            {line.rest ? <Words tone="mute">{line.rest}</Words> : null}
          </View>
          {of.quote}
        </View>
      ) : all.length > 1 ? (
        <Words as="note">{said(line)}</Words>
      ) : null}
      {one ? (
        <OneFact of={of} here={one} onKeep={() => void keep([one.fact])} />
      ) : (
        <View role="list">
          {all.map((f, i) => {
            // Under the question of how often a report is due, the report is named by what it is.
            const own = !alone && f.said.rhythm && f.fact.kind === 'obligation' ? { value: isolate(itemTitle(asItem(f.fact)) ?? ''), rest: null } : factLine(locale, today, f.said);
            const open = picked === f.fact.id;
            return (
              <View key={f.fact.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
                <Target to={{ onPress: () => setPicked(open ? null : f.fact.id) }} ring="inside" aria-expanded={open} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8 }}>
                  <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
                    <Words as="note">{said(own)}</Words>
                  </View>
                  {isOpen(f.fact) && !readOnly ? (
                    <Words as="small" weight="500" tone="mute" piece>
                      {contractPaperWords(locale).heard.check}
                    </Words>
                  ) : null}
                </Target>
                {open ? (
                  <View style={{ paddingBottom: 12 }}>
                    <OneFact of={of} here={f} onKeep={() => void keep([f.fact])} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
      {!one && toCheck.length > 1 && !readOnly ? (
        <Acts>
          <Second small={of.as === 'card'} waiting={facts.busy.length > 1} landing={`facts:${passage.id}`} onPress={() => void keep(toCheck)}>
            {pluralise(locale, w.confirmAll, toCheck.length)}
          </Second>
        </Acts>
      ) : null}
      {facts.failed && all.some((f) => f.fact.id === facts.failed!.id) ? <NotSaved error={facts.failed.error} why={facts.elsewhere ? contractPaperWords(locale).elsewhere : undefined} /> : null}
    </View>
  );
}

/** What was read, what it is used for, who stands behind it, and what can be said of it. */
function OneFact({ of, here, onKeep }: { of: CardOf; here: FactHere; onKeep: () => void }) {
  const { c, locale, m } = useLook();
  const { fact } = here;
  const w = contractPaperWords(locale).fact;
  const { document, facts, readOnly } = of;
  const used = usedIn(of, fact);
  const page = used === 'schedule' ? m.nav.plan : m.nav.contract;
  const own = factLine(locale, of.data.dates.today, here.said);
  const owed = (fact.fields as { owedBy?: 'client' | 'supplier' | 'both' | 'other' | null }).owedBy;
  // Only what its line hasn't said already.
  const title = fieldRows(m, locale, asItem(fact)).filter((r) => r.text && r.value && !own.value.includes(r.value) && !(own.rest ?? '').includes(r.value) && r.key !== 'rateBase' && r.key !== 'dueRule');
  const about = fact.kind === 'obligation' || fact.kind === 'scope' || fact.kind === 'acceptance_criterion' ? ((fact.fields as Record<string, string | null>)[fact.kind === 'scope' ? 'statement' : fact.kind === 'obligation' ? 'description' : 'criterion'] ?? null) : null;
  const by = isOpen(fact) || (fact.added && fact.reviewStatus === 'confirmed') ? null : fact.reviewedOn ? interpolate(fact.reviewStatus === 'corrected' ? w.changed : w.confirmed, { date: formatDate(locale, fact.reviewedOn, 'medium') }) : null;
  const was = wasRead(m, locale, fact);
  return (
    <View style={{ gap: 6 }}>
      {about && !own.value.includes(about) ? (
        <Words as="note" record="whole">
          {about}
        </Words>
      ) : null}
      {title.map((r) => (
        <Words key={r.key} as="note" record="whole" tone="mute">
          {r.value}
        </Words>
      ))}
      {owed ? (
        <Words as="note" tone="mute">
          {w.owes[owed]}
        </Words>
      ) : null}
      {fact.needsConfirmation && isOpen(fact) ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ paddingTop: 2 }}>
            <Icon icon={WarningIcon} size={16} color={c.ink} />
          </View>
          <Words as="note" weight="500" style={{ flexShrink: 1 }}>
            {w.look[fact.needsConfirmation]}
          </Words>
        </View>
      ) : null}
      {used ? (
        <Rows>
          <Row plain caret name={<Words as="note">{interpolate(w.used, { page })}</Words>} open={{ href: PAGE_HREF[used] }} />
        </Rows>
      ) : null}
      {fact.added ? (
        <Words as="note" tone="mute">
          {handSaid(locale, fact.added)}
        </Words>
      ) : null}
      {fact.origin === 'answered' || by ? (
        <Words as="note" tone="mute">
          {[fact.origin === 'answered' ? w.answer : null, by].filter(Boolean).join(' ')}
        </Words>
      ) : null}
      {isOpen(fact) && fact.sameAs ? (
        <Words as="note" weight="500">
          {byHandWords(locale).again}
        </Words>
      ) : null}
      {was ? (
        <Words as="note" tone="mute">
          {was}
        </Words>
      ) : null}
      {fact.note ? (
        <Words as="note" record="whole">
          {fact.note}
        </Words>
      ) : null}
      {readOnly ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, marginTop: 2 }}>
          {isOpen(fact) ? (
            <Second small={of.as === 'card'} waiting={facts.busy.includes(fact.id)} landing={`fact:${fact.id}`} onPress={onKeep}>
              {w.confirm}
            </Second>
          ) : null}
          <Act small onPress={() => of.onChange(fact)}>
            {w.change}
          </Act>
          <Act small onPress={() => of.onLeave(fact)}>
            {document.kind === 'contract' ? w.not : w.notFile}
          </Act>
        </View>
      )}
    </View>
  );
}

/** The line in the column: the clause's number, what stands first in ink, and a stone while it waits. */
export function BesideLine({ of, open, onOpen }: { of: Pick<CardOf, 'passage' | 'document' | 'beside' | 'data' | 'answered'>; open: boolean; onOpen: () => void }) {
  const { locale, scale } = useLook();
  const w = contractPaperWords(locale);
  const line = useLine(of);
  const node = usePlace<TargetNode>(`line:${of.passage.id}`);
  if (!line) return null;
  return (
    <Target ref={node} to={{ onPress: onOpen }} aria-expanded={open} style={{ flexDirection: 'row', borderRadius: 6 }}>
      {/* The line is as low as its words; a finger finds more round it. */}
      <View style={{ position: 'absolute', top: -6, bottom: -6, start: 0, end: 0 }} />
      {of.passage.clauseRef ? (
        <View style={{ width: NUMBER * scale }}>
          <Words as="note" weight="500" tone="mute" piece figures>
            {of.passage.clauseRef}
          </Words>
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
            <LineWords line={line} waits={line.waits ? (line.waits === 'settle' ? w.heard.open : w.heard.check) : null} />
      </View>
    </Target>
  );
}

/** What stands first in ink, what it is after it, and a stone at its end while it waits. */
function LineWords({ line, waits }: { line: NonNullable<ReturnType<typeof useLine>>; waits: string | null }) {
  const stone = waits ? <Stone state="open" size={0.72} /> : null;
  return (
    <Words as="note" tone="mute" balance>
      <Words weight="600" tone="ink">
        {line.value}
      </Words>
      {line.rest ? ` ${line.rest}` : null}
      {stone ? <View style={{ paddingStart: 8, justifyContent: 'center' }}>{stone}</View> : null}
      {waits ? <Heard>{` ${waits}`}</Heard> : null}
    </Words>
  );
}
