/**
 * A decision, from its question to what came of it (docs/ui/pages/sheets-states.md section 3): how long is left, who holds
 * it and what it rests on while it waits; what there is to choose between for whoever decides; and once it is made, what
 * was chosen and why, what has passed since, and how it turned out. Whose it is decides which of these a reader meets. A
 * client request's decision lives on its request's page.
 */
import { useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { formatDate, interpolate, pluralise, type DecisionPageWords } from '@almodeer/i18n';
import { BackTo, Band, Brief, Col, Cols, Heading, LargeThing, Loading, Menu, NotLoaded, NotShared, Row, Rows, Tool, useInFrame, useLook, usePage, usePlace, useTell, Words } from '../kit';
import { httpStatus } from '../lib/trpc';
import { useRefreshMoney, type DecisionPage as Page } from '../money/data';
import { optionConsequence } from '../money/decisionWords';
import { Countdown, Stone } from '../drawings';
import { useSession } from '../state/session';
import { Talk } from '../status/Talk';
import { DotsThreeIcon } from '../ui/icons';
import { HowItTurned, WhatWasChosen } from './After';
import { Own } from './Own';
import { AskPanel, DropPanel, LookBackPanel, RemovePanel, RiskPanel, SettlePanel } from './Panels';
import { Asked, Background, OptionRows, Part, Refused, RestsOn, useDecisionWords } from './parts';
import { ChangePanel } from './QuestionPanel';
import { useDecision, useDecisionActs, type DecisionRead } from './useDecision';
import { headlineOf, stageOf, type Stage } from './view';
import { ReadyToAsk, WithManager, WithSponsor } from './Waits';
import { Yours } from './Yours';

type Way = { words: string; href: string };
type PanelId = 'look' | 'sponsor' | 'change' | 'risk' | 'settle' | 'drop' | 'remove';

export default function DecisionPage({ space }: { space: 'plan' | 'run' }) {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { read, error, retry } = useDecision(id);
  const w = useDecisionWords(read?.of.today ?? '');
  const back = space === 'plan' ? { words: w.title, href: '/plan/decisions' } : { words: w.runTitle, href: '/run/decisions' };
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
  return <Brief name={name} back={<BackTo {...back} />} top={children} />;
}

const nameOf = (stage: Stage, w: DecisionPageWords) => (stage === 'back' || stage === 'turned' ? w.looked : stage === 'own' || stage === 'decided' ? w.decision : w.question);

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
  const close = () => setPanel(null);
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
        acts={acts}
        w={w}
        onClose={close}
        onGone={() => {
          router.replace(back.href as Href);
          void refresh();
        }}
      />
    ),
  };
  return (
    <>
      <Brief
        name={name}
        back={<BackTo {...back} />}
        end={menu.length ? <Menu label={w.more} groups={menu} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} /> : undefined}
        top={
          <>
            <LargeThing says={headlineOf({ locale, today }, stage, decision)} />
            <Refused error={acts.withdraw.error} />
            <Body {...at} stage={stage} onPanel={setPanel} onSelf={setSelf} offered={found === 'ready'} />
          </>
        }
      >
        <Band>
          <Comments of={of} w={w} />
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

/** Two columns where the page is wide: the question and what it rests on, and beside it what is done about it. */
function Body({ read, acts, w, stage, onPanel, onSelf, offered }: BodyProps) {
  const { layout } = useLook();
  const { wide } = usePage();
  const { of } = read;
  const { decision, rests, ask, today, canManage, options } = of;
  const at = { read, acts, w };
  const phone = layout === 'phone';
  const after = stage === 'back' || stage === 'decided' || stage === 'turned';
  const left = decision.decideBy && decision.decideBy > today && (stage === 'waits' || stage === 'reads') ? <Countdown today={today} until={decision.decideBy} calendar={read.calendar} notes={[{ on: decision.decideBy, words: w.isDue }]} /> : null;
  const question = (
    <View>
      {stage === 'answer' && ask ? (
        <Words as="note" tone="mute" style={{ marginBottom: 6 }}>
          {w.asksYouOf(ask.askedBy, ask.askedOn ?? decision.raisedOn)}
        </Words>
      ) : null}
      <Asked of={decision} />
      <Background of={of} w={w} />
    </View>
  );
  const behind = (
    <>
      {of.slip ? <Slip of={of} w={w} /> : null}
      {of.issue ? <Issue of={of.issue} w={w} /> : null}
      {rests && !after ? <RestsOn of={rests} today={today} w={w} /> : null}
    </>
  );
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
    ) : canManage || decision.lookBackOn || decision.outcome ? (
      <HowItTurned {...at} asks={stage === 'back'} onDay={() => onPanel('look')} onSettle={() => onPanel('settle')} />
    ) : null;
  const ifs = stage === 'waits' && options.length ? <OptionRows read={read} options={options} w={w} /> : null;
  const chosen = after ? <WhatWasChosen {...at} /> : null;
  if (phone || !wide)
    return (
      <View style={{ marginTop: 20, gap: 32 }}>
        {left}
        {stage === 'waits' ? does : null}
        {question}
        {stage === 'waits' ? null : does}
        {chosen}
        {of.slip || of.issue || (rests && !after) ? <View style={{ marginTop: -28 }}>{behind}</View> : null}
        {ifs}
      </View>
    );
  const even = stage === 'own' || stage === 'answer' || stage === 'ready';
  return (
    <View style={{ marginTop: 36 }}>
      <Cols>
        <Col of={even ? 6 : 7}>
          {left}
          <View style={{ marginTop: left ? 48 : 0 }}>{question}</View>
          {chosen}
          {behind}
        </Col>
        {does ? (
          <Col of={even ? 6 : 5}>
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
  const day = (on: string) => formatDate(locale, on, 'long');
  const lines = [
    f.saidBy && f.saidOn ? w.slipSaid(f.saidBy, f.saidOn) : null,
    f.waiting > 0 ? pluralise(locale, say.slipWaiting, f.waiting) : say.slipNoneWaiting,
    f.critical ? say.slipCritical : say.slipNotCritical,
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

function Comments({ of, w }: { of: Page; w: DecisionPageWords }) {
  const { project } = useSession();
  const place = usePlace<ComponentRef<typeof View>>('comments');
  if (!project) return null;
  return (
    <View style={{ maxWidth: 640 }}>
      <View ref={place} tabIndex={-1} style={{ marginBottom: 16 }}>
        <Heading size="name">{w.comments}</Heading>
      </View>
      <Talk target={{ projectId: project.id, subjectType: 'decision', subjectId: of.decision.id, readers: { kind: 'decision' } }} />
    </View>
  );
}
