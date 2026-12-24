import { useMemo, useState, type ComponentRef, type ReactNode } from 'react';
import { View, type Text } from 'react-native';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { headlines, heardWords, partsWords, type HeardHow, type HeardWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Silence } from '../../drawings';
import { Act, Acts, Answers, Band, Brief, Col, Cols, DatedRow, Done, Go, Heading, LargeThing, Loading, NotLoaded, NotSaved, Row, Rows, Second, useInFrame, useLanding, useLook, usePage, usePlace, Words, type Press } from '../../kit';
import { useCalendar, usePlan } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { registerHref } from '../../registers/registerHref';
import { useSession } from '../../state/session';
import { Icon, type IconComponent } from '../../ui/Icon';
import { BuildingsIcon, ClipboardTextIcon, EnvelopeSimpleIcon, LinkSimpleIcon, ListChecksIcon, ScrollIcon, WarningIcon } from '../../ui/icons';
import { useNotHeard, type NotHeardLine } from '../data';
import { Letter } from './Letter';
import { canAsk, opensOf, quietOf, saysOf, silencesOf, withSettled, type Silent } from './read';
import { useAnswers, type Answers as Given } from './useAnswers';

type List = AppRouterOutputs['notHeard']['list'];

const HOWS: readonly HeardHow[] = ['phone', 'message', 'meeting'];
const ICONS: Record<NotHeardLine['kind'], IconComponent> = { party: BuildingsIcon, commitment: ListChecksIcon, review: ClipboardTextIcon, reply: EnvelopeSimpleIcon, dependency: LinkSimpleIcon, duty: ScrollIcon, risk: WarningIcon };

/**
 * Not heard yet (docs/foresight.md section 8), for the project's managers: what word was expected on by now, each with the
 * days without one drawn, the ways to ask for it, and two ways to settle it with one press. Every line is a record or a
 * company, never a person, and silence is said in ink, because it isn't lateness. Under it, what others owe next.
 */
export function HeardPage() {
  const { m } = useLook();
  const { managing, query } = useNotHeard();
  const name = m.notHeard.title;
  useInFrame({ name, back: { words: m.nav.spaces.run, href: '/run' } });
  if (!managing) return <Redirect href={'/run' as Href} />;
  if (query.data) return <TheSilences list={query.data} name={name} />;
  return (
    <Brief
      name={name}
      waiting
      top={query.isError ? <NotLoaded error={query.error} onRetry={() => void query.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'drawing', height: 110 }, { kind: 'button' }]} />}
    />
  );
}

interface Page {
  w: HeardWords;
  today: string;
  clientId: string | null;
  answers: Given;
  /** The project manager sends what goes to another company. */
  sends: boolean;
  off: (day: string) => boolean;
  /** The line that is asked how it was heard. */
  how: string | null;
  ask: (key: string | null) => void;
  read: (letter: { id: string; party: string }) => void;
  open: (line: NotHeardLine) => { words: string; to: Press } | null;
}

function TheSilences({ list, name }: { list: List; name: string }) {
  const { locale, layout } = useLook();
  const { party } = useLocalSearchParams<{ party?: string }>();
  const { project, projectRole } = useSession();
  const sheet = useTaskSheet();
  const calendar = useCalendar(usePlan().data);
  const { today, clientId, next } = list;
  const w = useMemo(() => heardWords(locale, today), [locale, today]);
  const answers = useAnswers(project!.id, w);
  const [how, ask] = useState<string | null>(null);
  const [letter, read] = useState<{ id: string; party: string } | null>(null);
  const open = silencesOf(list.lines, party);
  const all = withSettled(open, answers.settled);
  const says = saysOf(
    open.filter(({ line }) => !answers.settled.some((s) => s.line.key === line.key)),
    list,
  );
  const words = { locale, today };
  // The one orange action is the first ask that can still be made, and then the message that waits to be sent.
  const isOpen = ({ line }: Silent) => !answers.settled.some((s) => s.line.key === line.key);
  const leads = (all.find((s) => isOpen(s) && canAsk(s.line)) ?? all.find((s) => isOpen(s) && projectRole === 'manager' && s.line.asked && 'prepared' in s.line.asked))?.line.key;
  const page: Page = {
    w,
    today,
    clientId,
    answers,
    sends: projectRole === 'manager',
    off: (day) => !!calendar && !calendar.isWorkday(day),
    how,
    ask,
    read,
    open: (line) => {
      const to = opensOf(line);
      return to && { words: w.ways[to.is], to: 'href' in to ? { href: to.href } : { onPress: () => sheet.open(to.taskId) } };
    },
  };
  const said = says.is === 'silent' ? headlines.unheard.silent(words, { days: says.days }) : says.is === 'waits' ? headlines.unheard.waits(words, { n: says.n }) : headlines.unheard.clear(words);
  return (
    <Brief name={name} top={<LargeThing says={said} />}>
      {all.length ? (
        <Band near>
          <View style={{ marginTop: layout === 'phone' ? 0 : 12 }}>
            <Matters all={all} page={page} leads={leads} />
          </View>
        </Band>
      ) : null}
      <Band ground="quiet">
        {next.length ? (
          <View style={{ maxWidth: 860 }}>
            <Heading>{w.next.title}</Heading>
            <Rows label={w.next.title}>
              {next.map((e) => (
                <DatedRow
                  key={`${e.kind}:${e.recordId}`}
                  when={{ on: e.on }}
                  today={today}
                  name={e.name}
                  note={w.from(e)}
                  open={e.kind === 'dependency' ? { href: registerHref('dependencies', e.recordId) } : e.kind === 'commitment' ? { onPress: () => sheet.open(e.recordId) } : undefined}
                />
              ))}
            </Rows>
          </View>
        ) : null}
        <View style={{ maxWidth: 760, marginTop: next.length ? 24 : 0, gap: 6 }}>
          <Words as="note" tone="mute">
            {w.reads}
          </Words>
          <Words as="note" tone="mute">
            {w.held}
          </Words>
        </View>
      </Band>
      {letter ? <Letter key={letter.id} {...letter} today={today} w={w} onClose={() => read(null)} /> : null}
    </Brief>
  );
}

/** A company that owes word on one thing speaks of that; anything else of itself. */
const aloneIn = ({ line, beneath }: Silent): NotHeardLine => (beneath.length === 1 ? beneath[0]! : line);

/** What stands under a name: what kind of thing it is, the one thing a company owes word on, and what the days beneath don't say. */
function underName(silent: Silent, { w, clientId }: Pick<Page, 'w' | 'clientId'>) {
  const { line, beneath } = silent;
  const alone = aloneIn(silent);
  return {
    kind: line.kind !== 'party' ? w.kind(line) : line.recordId === clientId ? w.kinds.client : null,
    thing: alone !== line ? alone.name : null,
    note: beneath.length > 1 ? w.owes(beneath.length) : w.besides(alone),
  };
}

/** The silences two by two, those beside each other on one ground. */
function Matters({ all, page, leads }: { all: readonly Silent[]; page: Page; leads: string | undefined }) {
  const { wide } = usePage();
  const lines = all.map((silent) => Object.values(underName(silent, page)).filter(Boolean).length);
  return (
    <Cols>
      {all.map((silent, at) => {
        const beside = wide ? lines[at ^ 1] : undefined;
        return (
          <Col key={silent.line.key} of={6}>
            <Matter silent={silent} at={at} page={page} leads={leads === silent.line.key} level={beside ?? null} />
          </Col>
        );
      })}
    </Cols>
  );
}

function Matter({ silent, at, page, leads, level }: { silent: Silent; at: number; page: Page; leads: boolean; /** How many lines stand under the name beside it, where there is one. */ level: number | null }) {
  const { layout } = useLook();
  const { w, today, answers, off } = page;
  const { line, beneath } = silent;
  const settled = answers.settled.find((s) => s.line.key === line.key);
  const quiet = quietOf(line, today);
  const refused = answers.refused?.key === line.key ? answers.refused.error : null;
  return (
    <View role="group" aria-label={line.name}>
      <Head line={line} under={underName(silent, page)} level={level ?? 0} />
      {settled ? (
        <View style={{ marginTop: 10 }}>
          <Done words={settled.did.words} undo={settled.did.undo} landing={settledAt(line, settled.how)} />
        </View>
      ) : (
        <>
          {beneath.length > 1 ? (
            <View style={{ marginTop: 10 }}>
              <Rows label={line.name}>
                {beneath.map((l) => (
                  <Row key={l.key} plain name={l.name} note={w.under(l)} open={page.open(l)?.to} />
                ))}
              </Rows>
            </View>
          ) : null}
          <View style={{ marginTop: 18 }}>
            <Silence today={today} since={quiet.since} needed={{ on: quiet.needed, words: w.neededOn(quiet.needed) }} off={off} level={level !== null} words={w.silence(quiet)} />
          </View>
          <View style={{ marginTop: 14 }}>
            <Ways line={line} opens={page.open(aloneIn(silent))} page={page} leads={leads} />
          </View>
          {refused ? <NotSaved error={refused} /> : null}
          <View style={{ marginTop: layout === 'phone' ? 12 : 8 }}>
            <Settle silent={silent} at={at} page={page} />
          </View>
        </>
      )}
    </View>
  );
}

/** What it is, whose, and what the days under it don't say. The mark says what kind of thing it is: no line has a person's face. */
function Head({ line, under: { kind, thing, note }, level }: { line: NotHeardLine; under: ReturnType<typeof underName>; level: number }) {
  const { c, layout, letters, scale } = useLook();
  const across = (layout === 'phone' ? 40 : 56) * Math.min(scale, 1.4);
  return (
    // As tall as the one beside it, so that the days of both stand on one line.
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14, minHeight: letters('name').lineHeight + level * letters('note').lineHeight }}>
      <View style={{ width: across, height: across, borderRadius: corners.full, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }}>
        <Icon icon={ICONS[line.kind]} size={across * 0.42} color={c.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="name" heading={2} landing record="longer">
          {line.name}
        </Words>
        {kind ? (
          <Words as="note" tone="mute">
            {kind}
          </Words>
        ) : null}
        {thing ? (
          <Words as="note" record="longer">
            {thing}
          </Words>
        ) : null}
        {note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
    </View>
  );
}

/** Asking for word, or how it was asked, and the way to the record itself. */
function Ways({ line, opens, page, leads }: { line: NotHeardLine; opens: { words: string; to: Press } | null; page: Page; leads: boolean }) {
  const { layout, locale } = useLook();
  const { w, answers, sends, read } = page;
  const land = useLanding();
  const wide = layout === 'phone';
  const way = canAsk(line);
  const letter = line.messageId && line.party ? { id: line.messageId, party: line.party.name } : null;
  const prepared = letter && line.asked && 'prepared' in line.asked ? letter : null;
  const waiting = answers.going === line.key;
  const asked = answers.asked.get(line.key);
  const button = (words: string, onPress: () => void): ReactNode => {
    const to = { onPress, waiting, wide, said: w.about(words, line.name), landing: `ask ${line.key}` };
    return leads ? <Go {...to}>{words}</Go> : <Second {...to}>{words}</Second>;
  };
  const write = async () => {
    const id = await answers.write(line.key);
    if (id) read({ id, party: line.party!.name });
  };
  const askOwners = async () => {
    if (await answers.askOwners(line.key)) land(`ask ${line.key}`);
  };
  const first = asked
    ? null
    : way === 'party'
      ? button(w.writeTo(line.party!.name), () => void write())
      : way === 'owner'
        ? button(w.ways.ask, () => void askOwners())
        : prepared
          ? button(sends ? partsWords(locale).send.read : w.ways.reads, () => read(prepared))
          : null;
  const rest = (
    <Acts>
      {wide ? null : first}
      {asked ? (
        <Done {...asked} landing={`ask ${line.key}`} />
      ) : line.asked && 'on' in line.asked ? (
        <Words as="note" weight="500">
          {w.askedOn(line.asked.on)}
        </Words>
      ) : null}
      {letter && !prepared ? <Act onPress={() => read(letter)}>{w.ways.wentOut}</Act> : null}
      {opens ? (
        <Act {...opens.to} said={w.about(opens.words, line.name)}>
          {opens.words}
        </Act>
      ) : null}
    </Acts>
  );
  if (!wide || !first) return rest;
  return (
    <View style={{ gap: 8 }}>
      {first}
      {rest}
    </View>
  );
}

/** Where the keyboard goes once a line is settled, and once that is taken back: to the words, and then to the way that was pressed. */
const settledAt = ({ key }: NotHeardLine, how: HeardHow | null) => `${how ? 'heard' : 'not needed'} ${key}`;

/** The two ways to settle it: it was heard some other way, or it isn't needed. Each is one press, and leaves its words and the way back. */
function Settle({ silent, at, page }: { silent: Silent; at: number; page: Page }) {
  const { w, answers, how, ask } = page;
  const { line } = silent;
  const land = useLanding();
  const settle = async (by: HeardHow | null) => {
    if (await answers.settle(silent, at, by)) {
      ask(null);
      land(settledAt(line, by));
    }
  };
  if (how === line.key) return <HowHeard line={line} page={page} onHeard={(by) => void settle(by)} />;
  return (
    <Acts>
      <Act
        small
        onPress={() => {
          ask(line.key);
          land(`how ${line.key}`);
        }}
        said={w.about(w.heard, line.name)}
        landing={settledAt(line, 'phone')}
      >
        {w.heard}
      </Act>
      <Act small onPress={() => void settle(null)} said={w.about(w.notNeeded, line.name)} landing={settledAt(line, null)}>
        {w.notNeeded}
      </Act>
    </Acts>
  );
}

/** How the word came: three answers of equal weight, and the way back to the two before them. */
function HowHeard({ line, page: { w, ask }, onHeard }: { line: NotHeardLine; page: Page; onHeard: (how: HeardHow) => void }) {
  const land = useLanding();
  const question = usePlace<ComponentRef<typeof Text>>(`how ${line.key}`);
  return (
    <View style={{ maxWidth: 440, marginTop: 10, gap: 6 }}>
      <Words as="note" weight="600" landing ref={question}>
        {w.how}
      </Words>
      <Answers label={w.how} answers={HOWS.map((id) => ({ id, words: w.hows[id] }))} chosen={null} onAnswer={onHeard} />
      <Acts>
        <Act
          small
          onPress={() => {
            ask(null);
            land(settledAt(line, 'phone'));
          }}
        >
          {w.cancel}
        </Act>
      </Acts>
    </View>
  );
}
