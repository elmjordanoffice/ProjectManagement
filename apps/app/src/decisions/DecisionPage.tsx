/**
 * A decision, from its question to what came of it (docs/ui/pages/sheets-states.md section 3). The question is the page's
 * title in every state, so whoever comes from a link reads what is asked before anything about it: then how long is left,
 * who holds it and what can be done, what each answer leads to and what it rests on while it waits; what there is to choose between for whoever decides; and once it is made, what
 * was chosen and why, what has passed since, and how it turned out. Whose it is decides which of these a reader meets. A
 * client request's decision lives on its request's page.
 */
import { useEffect, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { interpolate, pluralise, slipDay, type DecisionPageWords } from '@almodeer/i18n';
import { BackTo, Band, Brief, Col, Cols, Heading, Loading, Menu, NotLoaded, NotShared, Row, Rows, Tool, useInFrame, useLanding, useLook, usePage, usePlace, useTell, Words } from '../kit';
import { httpStatus } from '../lib/trpc';
import { SaidOf, useSaidOf } from '../conversation/SaidOf';
import { useRefreshMoney, type DecisionPage as Page } from '../money/data';
import { optionConsequence } from '../money/decisionWords';
import { Countdown, Stone } from '../drawings';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { Talk } from '../status/Talk';
import { DotsThreeIcon } from '../ui/icons';
import { HowItTurned, WhatWasChosen } from './After';
import { Own } from './Own';
import { AskPanel, DropPanel, LookBackPanel, RemovePanel, RiskPanel, SettlePanel } from './Panels';
import { Background, HowItStands, OptionRows, Part, Question, Refused, RestsOn, useDecisionWords } from './parts';
import { ChangePanel } from './QuestionPanel';
import { useDecision, useDecisionActs, type DecisionRead } from './useDecision';
import { headlineOf, stageOf, type Stage } from './view';
import { ReadyToAsk, WithManager, WithSponsor } from './Waits';
import { Yours } from './Yours';

type Way = { words: string; href: string };
type PanelId = 'look' | 'sponsor' | 'change' | 'risk' | 'settle' | 'drop' | 'remove';

export default function DecisionPage() {
  const { id = '', at } = useLocalSearchParams<{ id: string; at?: string }>();
  const land = useLanding();
  // Whoever comes to answer what was asked about it stands where it was asked.
  useEffect(() => {
    if (at === 'comments') land('comments');
  }, [at, id, land]);
  const { read, error, retry } = useDecision(id);
  const w = useDecisionWords(read?.of.today ?? '');
  const back = { words: w.title, href: '/run/decisions' };
  if (read?.of.decision.changeRequestId) return <Redirect href={`/plan/scope/changes/${read.of.decision.changeRequestId}` as Href} />;
  // Another decision is another page, with nothing chosen or written on the last.
  if (read) return <Open key={id} read={read} back={back} w={w} />;
  return (
    <Framed name={w.decision} back={back}>
      {!error ? <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'rows', count: 3 }]} /> : httpStatus(error) === 404 ? <NotShared back={back} /> : <NotLoaded error={error} onRetry={retry} />}
    </Framed>
  );
}

function Framed({ name, back, children }: { name: string; back: Way; children: ReactNode }) {
  useInFrame({ name, back });
  return <Brief name={name} back={<BackTo {...back} />} waiting top={children} />;
}

const nameOf = (stage: Stage, w: DecisionPageWords) => (stage === 'back' || stage === 'turned' ? w.looked : stage === 'decided' ? w.decision : w.question);

function Open({ read, back, w }: { read: DecisionRead; back: Way; w: DecisionPageWords }) {
  const { locale } = useLook();
  const router = useRouter();
  const tell = useTell();
  const refresh = useRefreshMoney();
  const { of } = read;
  const { decision, ask, options, canManage, today } = of;
  const acts = useDecisionActs(decision, locale);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [self, setSelf] = useState(false);
  const found = stageOf(of);
  // Written for the sponsor, it can still be decided here by whoever would have asked.
  const stage = found === 'ready' && self ? 'own' : found;
  const name = nameOf(stage, w);
  useInFrame({ name, back });
  const close = useShut(panel, setPanel);
  const at = { read, acts, w };

  const settled = decision.status === 'open' && !ask?.askedAt;
  const consequence = decision.chosen ? optionConsequence(locale, decision.chosen) : null;
  const ways = [
    ...(settled && decision.kind === 'general'
      ? [
          ...(ask ? [{ words: w.askPanel.withdraw, onPress: () => acts.withdraw.mutate(undefined, { onSuccess: () => (setSelf(false), tell(w.askPanel.withdrawn)) }) }] : of.sponsors.length ? [{ words: w.menu.sponsor, onPress: () => setPanel('sponsor') }] : []),
          { words: w.menu.change, onPress: () => setPanel('change') },
          ...(options.some((o) => o.origin !== 'code') ? [{ words: w.menu.drop, onPress: () => setPanel('drop') }] : []),
        ]
      : []),
    ...(of.canRaiseRisk && consequence ? [{ words: w.menu.risk, onPress: () => setPanel('risk') }] : []),
  ];
  const last = settled && decision.kind !== 'request' ? [{ words: w.menu.remove, onPress: () => setPanel('remove') }] : [];
  const menu = canManage ? [ways, last].filter((group) => group.length) : [];

  const panels: Record<PanelId, ReactNode> = {
    look: <LookBackPanel {...at} onClose={close} />,
    sponsor: <AskPanel {...at} onClose={close} />,
    change: <ChangePanel {...at} onClose={close} />,
    risk: <RiskPanel {...at} onClose={close} />,
    settle: <SettlePanel {...at} onClose={close} />,
    drop: <DropPanel {...at} onClose={close} />,
    remove: (
      <RemovePanel
        {...at}
        onClose={close}
        onGone={() => {
          router.replace(back.href as Href);
          void refresh();
        }}
      />
    ),
  };
  // On the day it is looked back on, the page asks how it turned out.
  const line =
    stage === 'back' ? null : (
      <>
        <HowItStands says={headlineOf({ locale, today }, stage, decision)} late={decision.status === 'open' && !!decision.decideBy && decision.decideBy < today} />
        {stage === 'closed' ? `. ${w.closed.nothing}` : null}
        {stage === 'answer' && ask ? `. ${w.asksYouOf(ask.askedBy, ask.askedOn ?? decision.raisedOn)}` : null}
      </>
    );
  return (
    <>
      <Brief
        name={name}
        back={<BackTo {...back} />}
        end={menu.length ? <Menu label={w.more} groups={menu} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} /> : undefined}
        top={
          <>
            <Question of={decision} line={line} />
            <Refused error={acts.withdraw.error} />
          </>
        }
        first={<Body {...at} stage={stage} onPanel={setPanel} onSelf={setSelf} offered={found === 'ready'} />}
      >
        <Band>
          <Comments of={of} w={w} asks={stage === 'answer'} />
        </Band>
      </Brief>
      {panel ? panels[panel] : null}
    </>
  );
}

interface BodyProps {
  read: DecisionRead;
  acts: ReturnType<typeof useDecisionActs>;
  w: DecisionPageWords;
  stage: Stage;
  onPanel: (panel: PanelId) => void;
  onSelf: (self: boolean) => void;
  /** It was written for the sponsor, who can still be asked. */
  offered: boolean;
}

/** Two columns where the page is wide: the days, what was written with the question and what it rests on, and beside them what is done about it. */
function Body({ read, acts, w, stage, onPanel, onSelf, offered }: BodyProps) {
  const { layout } = useLook();
  const { wide } = usePage();
  const { of } = read;
  const { decision, rests, today, canManage, options } = of;
  const at = { read, acts, w };
  const phone = layout === 'phone';
  const after = stage === 'back' || stage === 'decided' || stage === 'turned';
  const closed = stage === 'closed';
  const left = decision.decideBy && decision.decideBy > today && (stage === 'waits' || stage === 'reads') ? <Countdown today={today} until={decision.decideBy} calendar={read.calendar} notes={[{ on: decision.decideBy, words: w.isDue }]} /> : null;
  const written = decision.context || decision.involved.length ? <Background of={of} w={w} /> : null;
  const said = useSaidOf({ type: 'decision', id: decision.id });
  const behind =
    of.slip || of.issue || (rests && !after) || said ? (
      // Each of its parts brings the space over it.
      <View style={{ marginTop: phone ? -28 : -36 }}>
        {of.slip ? <Slip of={of} w={w} /> : null}
        {of.issue ? <Issue of={of.issue} w={w} /> : null}
        {rests && !after ? <RestsOn of={rests} today={today} w={w} /> : null}
        {said ? (
          <Part title={said.w.title}>
            <SaidOf of={said} />
          </Part>
        ) : null}
      </View>
    ) : null;
  const does: ReactNode =
    stage === 'waits' ? (
      <WithSponsor {...at} />
    ) : stage === 'reads' ? (
      <WithManager {...at} />
    ) : stage === 'answer' ? (
      <Yours {...at} />
    ) : stage === 'ready' ? (
      <ReadyToAsk {...at} onChange={() => onPanel('sponsor')} onSelf={read.leads ? () => onSelf(true) : null} />
    ) : stage === 'own' ? (
      <Own {...at} onBack={offered ? () => onSelf(false) : undefined} />
    ) : closed ? null : canManage || decision.lookBackOn || decision.outcome ? (
      <HowItTurned {...at} asks={stage === 'back'} onDay={() => onPanel('look')} onSettle={() => onPanel('settle')} />
    ) : null;
  const ifs = stage === 'waits' && options.length ? <OptionRows read={read} options={options} w={w} /> : null;
  const chosen = after ? <WhatWasChosen {...at} dated={stage === 'decided'} /> : null;
  if (phone || !wide)
    return (
      <View style={{ gap: 32 }}>
        {left}
        {stage === 'waits' ? null : written}
        {/* What was decided comes before the day to look back on it; how it turned out, before what was chosen. */}
        {stage === 'decided' ? chosen : null}
        {/* What is late, and by how much, is read before it is answered. */}
        {of.slip && !after ? behind : null}
        {does}
        {stage === 'decided' ? null : chosen}
        {stage === 'waits' ? written : null}
        {ifs}
        {of.slip && !after ? null : behind}
      </View>
    );
  const even = stage === 'own' || stage === 'answer' || stage === 'ready';
  const beside = left || written || chosen || behind;
  return (
    <View>
      <Cols>
        {beside ? (
          <Col of={even ? 6 : 7}>
            <View style={{ gap: 40 }}>
              {left}
              {written}
              {chosen}
              {behind}
            </View>
          </Col>
        ) : null}
        {does ? (
          <Col of={beside && !even ? 5 : beside ? 6 : 8}>
            {does}
            {ifs ? <View style={{ marginTop: 28 }}>{ifs}</View> : null}
          </Col>
        ) : null}
      </Cols>
    </View>
  );
}

/** What code reads beside a slip: who said it will miss its date, who waits on it, and where its date comes from. */
function Slip({ of, w }: { of: Page; w: DecisionPageWords }) {
  const { locale, m } = useLook();
  const say = m.money.decisions;
  const f = of.slip!;
  // What waited on it waits no more once it is done.
  const closed = of.decision.status === 'closed';
  const day = (on: string) => slipDay({ locale, today: of.today }, on);
  const lines = [
    f.saidBy && f.saidOn ? w.slipSaid(f.saidBy, f.saidOn) : null,
    closed ? null : f.waiting > 0 ? pluralise(locale, say.slipWaiting, f.waiting) : say.slipNoneWaiting,
    closed || f.critical === null ? null : f.critical ? say.slipCritical : say.slipNotCritical,
    f.deadline ? interpolate(f.deadline.source ? say.slipDeadline : say.slipDeadlineNoSource, { date: day(f.deadline.on), source: f.deadline.source ?? '' }) : f.due ? interpolate(say.slipDue, { date: day(f.due) }) : null,
  ].filter((line): line is string => !!line);
  return (
    <Part title={w.slip.title}>
      {lines.map((line) => (
        <Words key={line}>{line}</Words>
      ))}
    </Part>
  );
}

/** The issue it was asked for: the reading's own, or one of the log's, which opens there. */
function Issue({ of, w }: { of: NonNullable<Page['issue']>; w: DecisionPageWords }) {
  const { m } = useLook();
  const say = m.money.decisions;
  const log = of.kind === 'entry';
  return (
    <Part title={w.issue}>
      <Rows label={w.issue}>
        <Row
          mark={<Stone state={of.open ? 'open' : 'done'} />}
          name={of.title}
          note={log ? (of.open ? say.issueLogOpen : say.issueLogResolved) : of.open ? say.issueOpen : say.issueSettled}
          {...(log ? { open: { href: `/plan/risks?entry=${of.id}` } } : null)}
        />
      </Rows>
    </Part>
  );
}

function Comments({ of, w, asks }: { of: Page; w: DecisionPageWords; /** The reader has to decide it. */ asks: boolean }) {
  const { project } = useSession();
  const place = usePlace<ComponentRef<typeof View>>('comments');
  if (!project) return null;
  return (
    <View style={{ maxWidth: 640 }}>
      <View ref={place} tabIndex={-1} style={{ marginBottom: 16 }}>
        <Heading size="name">{w.comments}</Heading>
      </View>
      <Talk target={{ projectId: project.id, subjectType: 'decision', subjectId: of.decision.id, readers: { kind: 'decision' }, asks }} />
    </View>
  );
}
