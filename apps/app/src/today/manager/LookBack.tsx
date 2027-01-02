import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { TileSize } from '@almodeer/tokens';
import { DECISION_OUTCOMES, type DecisionOutcome, type Matter } from '@almodeer/domain';
import { AnswerPills, Answers, ChosenChip, Done, LeadFoot, LeadLine, Loading, NotLoaded, NotSaved, Row, Sides, Third, Tile, TileActs, useLook, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useKeptPress } from '../../lib/useKeptPress';
import { optionLabel } from '../../money/decisionWords';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { useDayPage } from '../day';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';

/** From the best to the worst, two to a row. */
const IN_ORDER: readonly DecisionOutcome[] = ['better', 'as_expected', 'mixed', 'worse'];

export type LookBackMatter = Extract<Matter, { kind: 'look_back' }>;

const useDecision = (matter: LookBackMatter) => {
  const trpc = useTRPC();
  const { projectId } = useDayPage();
  return useQuery(trpc.decisions.get.queryOptions({ projectId, id: matter.decision.decisionId }));
};

/** Keeps how it turned out. A decision that was not as expected leaves a lesson to confirm. */
function useTurned(matter: LookBackMatter) {
  const { acts, visit, say } = useDayPage();
  const read = useDecision(matter);
  return useKeptPress<number, DecisionOutcome>(read.data?.decision.version, read.isError, (turned, version) => {
    void visit.act(
      matter.key,
      async () => {
        await acts.outcome(matter.decision.decisionId, version, turned);
        return { words: say.turnedOut(say.look.outcomes[turned]) };
      },
      turned,
    );
  }).press;
}

/** What was chosen, with the day beside it, or under it where the two have no room in a line. They come together, so nothing moves when they do. */
function Chosen({ matter, read }: { matter: LookBackMatter; read: ReturnType<typeof useDecision> }) {
  const { locale } = useLook();
  const { say } = useDayPage();
  const { decidedOn } = matter.decision;
  const chosen = read.data?.options.find((o) => o.id === read.data.decision.chosen?.id);
  if (read.isPending) return <Loading blocks={[{ kind: 'button' }]} />;
  return (
    <>
      {read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 }}>
        {chosen ? <ChosenChip>{optionLabel(locale, chosen)}</ChosenChip> : null}
        {decidedOn ? (
          <Words as="note" tone="mute" style={{ marginTop: 8 }}>
            {say.decidedOn(decidedOn, false)}
          </Words>
        ) : null}
      </View>
    </>
  );
}

/** A decision that has reached the day it is looked back on: what was asked, what was chosen, and how it turned out, in one press. */
export function LookBackTile({ matter, size }: { matter: LookBackMatter; size?: TileSize }) {
  const { go, visit, say } = useDayPage();
  const read = useDecision(matter);
  const turned = useTurned(matter);
  const { did, error } = visit.of(matter.key);
  const { question, decisionId } = matter.decision;
  return (
    <Tile name={say.tiles.look} size={size} open={{ words: say.matter.openDecision, ...go({ href: `/run/decisions/${decisionId}` }) }}>
      <Sides
        shares
        acts={
          did ? (
            <TileActs>
              <Done {...did} landing={matter.key} />
            </TileActs>
          ) : (
            <AnswerPills landing={matter.key} answers={IN_ORDER.map((id) => ({ id, words: say.look.outcomes[id] }))} onAnswer={(id) => turned(id as DecisionOutcome)} />
          )
        }
      >
        <Words record="longer" style={{ marginTop: 4 }}>
          {question}
        </Words>
        <Chosen matter={matter} read={read} />
        {error ? <NotSaved error={error} /> : null}
      </Sides>
    </Tile>
  );
}

/** The same as the thing in hand: its four answers are what there is to do. */
export function LookBackLead({ matter }: { matter: LookBackMatter }) {
  const { layout } = useLook();
  const { acts, go, visit, say } = useDayPage();
  const read = useDecision(matter);
  const turned = useTurned(matter);
  const { busy, error } = visit.of(matter.key);
  const leave = leaving(matter, { acts, say });
  const { question, decisionId } = matter.decision;
  const phone = layout === 'phone';
  const page = go({ href: `/run/decisions/${decisionId}` });
  return (
    <Tile tone="lead" size="lead">
      <HandSays>
        <LeadLine words={say.tiles.look} open={phone ? undefined : { words: say.matter.openDecision, ...page }} />
        <Words weight="600" record="whole" style={{ marginTop: phone ? 14 : 20 }}>
          {question}
        </Words>
        <Chosen matter={matter} read={read} />
      </HandSays>
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot>
        <View style={phone ? { marginTop: -8 } : { flexBasis: '100%', maxWidth: 560 }}>
          <AnswerPills answers={IN_ORDER.map((id) => ({ id, words: say.look.outcomes[id] }))} onAnswer={(id) => turned(id as DecisionOutcome)} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
          {phone ? <Third {...page}>{say.matter.openDecision}</Third> : null}
          {leave ? <Third onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does))}>{leave.words}</Third> : null}
        </View>
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** The same in a panel, with every option there was and why this one was chosen. */
export function Decided({ matter }: { matter: LookBackMatter }) {
  const { c, locale, scale } = useLook();
  const { go, say } = useDayPage();
  const read = useDecision(matter);
  const chosen = read.data?.decision.chosen?.id;
  const { decidedOn, question, decisionId } = matter.decision;
  const reason = read.data?.decision.reason;
  return (
    <>
      <View style={{ marginVertical: -11 }}>
        <Row name={question} open={go({ href: `/run/decisions/${decisionId}` })} />
      </View>
      {read.isPending ? <Loading blocks={[{ kind: 'rows', count: 2 }]} /> : read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : null}
      <View role="list" style={{ marginTop: 12 }}>
        {(read.data?.options ?? []).map((option) => {
          const on = option.id === chosen;
          return (
            <View key={option.id} role="listitem" style={{ flexDirection: 'row', gap: 10, paddingVertical: 4 }}>
              <View style={{ width: 16 * scale, paddingTop: 3 }}>{on ? <Icon icon={CheckIcon} weight="bold" size={16 * scale} color={c.ink} /> : null}</View>
              <Words weight={on ? '500' : undefined} tone={on ? 'ink' : 'mute'} record="whole" style={{ flexShrink: 1 }}>
                {optionLabel(locale, option)}
              </Words>
            </View>
          );
        })}
      </View>
      {decidedOn ? (
        <Words as="note" tone="mute" style={{ marginTop: 12 }}>
          {say.decidedOn(decidedOn, !!reason)}
        </Words>
      ) : null}
      {reason ? (
        <Words as="note" record="whole">
          {reason}
        </Words>
      ) : null}
    </>
  );
}

/** How it turned out, under it: four equal answers. */
export function TurnedOut({ matter }: { matter: LookBackMatter }) {
  const { layout } = useLook();
  const { visit, say } = useDayPage();
  const turned = useTurned(matter);
  const { did, chosen, error } = visit.of(matter.key);
  return (
    <>
      {/* Over the answers, which stay where the thumb is. */}
      {error ? <NotSaved error={error} /> : null}
      <Words as="note" weight="500" style={{ marginTop: layout === 'phone' ? 0 : 18, marginBottom: 10 }}>
        {say.look.question}
      </Words>
      {did ? (
        <Done {...did} landing={matter.key} />
      ) : (
        <Answers label={say.look.question} answers={DECISION_OUTCOMES.map((id) => ({ id, words: say.look.outcomes[id] }))} chosen={chosen as DecisionOutcome | null} onAnswer={turned} />
      )}
    </>
  );
}
