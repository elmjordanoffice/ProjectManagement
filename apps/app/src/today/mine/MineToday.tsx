import { View } from 'react-native';
import { headlines } from '@almodeer/i18n';
import type { Commitment } from '../../commitments/data';
import { Chain, Countdown, Face, StepLines, Steps, useChainList, type LateWork } from '../../drawings';
import { Band, Brief, Col, Cols, Heading, LargeThing, ListPanel, Pile, useInFrame, useLook, usePage, Words, type Headline } from '../../kit';
import { Target } from '../../kit/Target';
import { AsideActs, AsideBody } from '../was/AsideParts';
import { isAside } from '../aside';
import type { PathOfWork } from '../chain';
import { DayProvider, useDayPage, useSays } from '../day';
import { useDay } from '../dayData';
import { faceOf, NOBODY } from '../faces';
import { Panels } from '../Panels';
import { AsidePart, NoDay, SmallFoot, StandupAgain, useStrip } from '../was/Parts';
import { useRetrospective } from '../Retrospective';
import { AskBand, askerOf, LastSaid, Late, useMineWords } from './Ask';
import { askedAbout, dateOf, lastWord, mineLead, othersBefore, ownMatter, pathOfMine, shownNext, waitedFor, type MineLead } from './mine';
import { NextForYou, WaitsFor } from './Rest';

/**
 * Today for someone on the team: their own late work and everything that waits behind it, and the one question it has. When
 * nothing of theirs is late, what they were asked about, or their next date, takes its place.
 */
export function MineToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const day = useDay(projectId);
  if (!day.list || !day.work.data) return <NoDay name={m.nav.spaces.today} read={!day.list && day.read.isError ? day.read : day.work} />;
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay />
      <Panels />
    </DayProvider>
  );
}

function useLeadSays(lead: MineLead): Headline {
  const { locale } = useLook();
  const { day, today, visit } = useDayPage();
  const says = useSays();
  const say = useMineWords();
  const at = { locale, today };
  switch (lead.kind) {
    case 'past':
      return headlines.mine.past(at, { n: lead.late.length });
    case 'word':
      return say.lines(lead.asked ? say.lead.asked : say.lead.mayMiss);
    case 'aside':
      return says(visit.shown.find((m) => m.key === lead.key)!);
    case 'next':
      return say.lines(say.lead.next, dateOf(day.work.data!, lead.next));
    case 'first':
      return headlines.mine.first(at, { on: dateOf(day.work.data!, lead.next) });
    default:
      return headlines.mine[lead.kind](at);
  }
}

function TheDay() {
  const { layout, m } = useLook();
  const { day, from, me, say: words, today, visit } = useDayPage();
  const say = useMineWords();
  const work = day.work.data!;
  const lead = mineLead(work, visit.shown);
  const asked = askedAbout(lead);
  // Whatever else they were asked about stands under what leads, and is answered in the same place.
  const more = visit.shown.flatMap((matter) => (matter.kind === 'own' || matter.kind === 'asked' ? (work.commitments.find((c) => ownMatter([matter], c.taskId)) ?? []) : [])).filter((c) => !asked.includes(c));
  const asks = [...asked, ...more];
  const phone = layout === 'phone';
  useInFrame({ name: m.nav.spaces.today });
  const strip = useStrip();
  const retrospective = useRetrospective();
  const path = lead.kind === 'past' && from ? pathOfMine(work, lead.late, from) : null;
  const asides = visit.shown.filter((matter) => isAside(matter) && !(lead.kind === 'aside' && lead.key === matter.key));
  return (
    <Brief name={words.greet(new Date().getHours(), me)} beside={words.day(today)} home end={strip ?? (phone ? <View /> : undefined)} top={<Lead lead={lead} path={path} />}>
      {asks.length ? (
        <Band ground="quiet" near={phone}>
          <AskBand of={asks} by={askerOf(work)} />
        </Band>
      ) : null}
      {phone && path?.then.length ? <Behind path={path} /> : null}
      {phone && lead.kind === 'word' && !lead.about.overdue ? (
        <Band>
          <Until c={lead.about} words={say.row.itsDate} />
        </Band>
      ) : null}
      <Band>
        <Pile>
          {asides.map((matter) => (
            <AsidePart key={matter.key} matter={matter} />
          ))}
          {retrospective}
          <Dates but={asks} />
        </Pile>
        <SmallFoot>
          <StandupAgain />
        </SmallFoot>
      </Band>
    </Brief>
  );
}

/** The reader's next dates beside what their work waits for. */
function Dates({ but }: { but: readonly Commitment[] }) {
  const { wide } = usePage();
  const { day } = useDayPage();
  const work = day.work.data!;
  const next = shownNext(work, but).length > 0;
  const waits = waitedFor(work).length > 0;
  if (!next && !waits) return null;
  return (
    <Cols>
      {next ? (
        <Col of={waits ? 7 : 12}>
          <NextForYou but={but} />
        </Col>
      ) : null}
      {waits ? (
        <Col of={next ? 5 : 12}>
          <View style={{ paddingStart: wide && next ? 40 : 0 }}>
            <WaitsFor work={work} />
          </View>
        </Col>
      ) : null}
    </Cols>
  );
}

/** The reader's own pieces say what they last said of them; anyone's days late are drawn beside. */
function useSaid(path: PathOfWork | null): PathOfWork | null {
  const { day } = useDayPage();
  const say = useMineWords();
  const work = day.work.data!;
  const byId = new Map(work.commitments.map((c) => [c.taskId, c]));
  // The first step may wait for more than what is drawn late before it.
  const [first, ...then] = path?.then ?? [];
  const others = first ? othersBefore(work, first.id, path!.late.map((piece) => piece.id)) : [];
  return path && { ...path, ...(first ? { then: [{ ...first, once: say.once(others) }, ...then] } : {}), late: path.late.map((piece): LateWork => ({ ...piece, said: <LastSaid c={byId.get(piece.id)!} by={work} />, doneOn: byId.get(piece.id)!.doneOn })) };
}

/** Their late work, or the next date, drawn; on a phone the piece in two lines, whose question comes straight after. */
function Lead({ lead, path }: { lead: MineLead; path: PathOfWork | null }) {
  const { layout, rtl } = useLook();
  const { over, open, shut, today, visit } = useDayPage();
  const phone = layout === 'phone';
  const says = useLeadSays(lead);
  const say = useMineWords();
  const said = useSaid(path);
  const list = useChainList({ today, late: said?.late ?? [], then: said?.then ?? [], waits: said?.waits ?? [] });
  const matter = lead.kind === 'aside' ? visit.shown.find((m) => m.key === lead.key) : undefined;
  // On a phone the question comes first, and the days left to its date under it.
  const to = 'next' in lead ? lead.next : lead.kind === 'word' && !lead.about.overdue && !phone ? lead.about : null;
  const about = lead.kind === 'past' ? lead.late : lead.kind === 'word' ? [lead.about] : [];
  return (
    <>
      <LargeThing says={says} />
      {/* A phone says it under the button, beside who sees the answer. */}
      {phone ? null : <AskedBy about={about} />}
      {said && !phone ? (
        <View style={{ marginTop: rtl ? 24 : 32 }}>
          <Chain today={today} late={said.late} then={said.then} waiting={said.waiting} onList={() => open('chain')} />
        </View>
      ) : null}
      {/* On a phone the question comes straight after, and names each of several itself. */}
      {(phone ? about.length === 1 : lead.kind === 'word') ? <Pieces of={about} /> : null}
      {matter && isAside(matter) ? (
        <>
          <AsideBody matter={matter} lead above={phone ? 28 : 18} />
          <View style={{ marginTop: phone ? 24 : 28 }}>
            <AsideActs matter={matter} lead />
          </View>
        </>
      ) : null}
      {to ? <Until c={to} words={lead.kind === 'word' ? say.row.itsDate : to.name} /> : null}
      {said ? <ListPanel {...list} open={over === 'chain'} onClose={shut} /> : null}
    </>
  );
}

/** The days from today to a piece's dates. */
function Until({ c, words }: { c: Commitment; words: string }) {
  const { layout } = useLook();
  const { day, today } = useDayPage();
  const on = dateOf(day.work.data!, c);
  if (!day.calendar || on < today) return null;
  const until = c.otherDue && c.otherDue > on ? c.otherDue : on;
  return (
    <View style={{ marginTop: layout === 'phone' ? 28 : 40 }}>
      <Countdown today={today} until={until} calendar={day.calendar} notes={[...new Set([on, until])].map((date) => ({ on: date, words }))} />
    </View>
  );
}

/** Who asked about it, and when, over the work itself. */
function AskedBy({ about }: { about: readonly Commitment[] }) {
  const { me, visit } = useDayPage();
  const say = useMineWords();
  const asked = about.map((c) => ownMatter(visit.shown, c.taskId)).find((m) => m?.askedBy && m.askedOn);
  if (!asked?.askedBy || !asked.askedOn) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
      <Face {...faceOf({ name: asked.askedBy, side: 'internal' }, me)} size="small" />
      <Words as="note" weight="600">
        {say.askedBy(asked.askedBy, asked.askedOn)}
      </Words>
    </View>
  );
}

/** The pieces themselves, each with its day and what was last said of it. */
function Pieces({ of }: { of: readonly Commitment[] }) {
  const { day, openTask, today } = useDayPage();
  const say = useMineWords();
  const phone = useLook().layout === 'phone';
  return (
    <View style={{ marginTop: phone ? 10 : 16, gap: 14 }}>
      {of.map((c) => (
        <View key={c.taskId}>
          <Target to={openTask(c.taskId)}>
            <Words as="name" record="longer">
              {c.name}
            </Words>
          </Target>
          {c.overdue ? <Late c={c} /> : null}
          {of.length > 1 && c.downstream > 0 ? (
            <Words as="note" tone="mute">
              {say.waitOnIt(c.downstream)}
            </Words>
          ) : null}
          {phone && c.overdue && lastWord(day.work.data!, c)?.checkedOn !== today && !c.kept ? null : <LastSaid c={c} by={day.work.data!} />}
        </View>
      ))}
    </View>
  );
}

/** On a phone, what waits for the late work, under its question. */
function Behind({ path: from }: { path: PathOfWork }) {
  const path = useSaid(from)!;
  const { today } = useDayPage();
  const say = useMineWords();
  const alone = path.late.reduce((n, piece) => n + (piece.alone ?? 0), 0);
  const count = path.waiting + alone + path.then.length;
  if (!count) return null;
  return (
    <Band>
      <Heading>{say.waitOnIt(count)}</Heading>
      <View style={{ marginTop: 14 }}>
        <Steps
          steps={path.then.map((step) => ({ id: step.id, who: step.who ?? NOBODY, name: step.name, note: <StepLines step={step} today={today} short after={0} /> }))}
          after={path.waiting > 0 ? { count: path.waiting, words: say.after(path.waiting, alone).count, rest: say.after(path.waiting, alone).rest } : null}
        />
      </View>
    </Band>
  );
}
