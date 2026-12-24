import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { DECISION_OUTCOMES, type Matter } from '@almodeer/domain';
import { Answers, Done, Loading, NotLoaded, NotSaved, Row, useLook, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { optionLabel } from '../../money/decisionWords';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { useDayPage } from '../day';

export type LookBackMatter = Extract<Matter, { kind: 'look_back' }>;

const useDecision = (matter: LookBackMatter) => {
  const trpc = useTRPC();
  const { projectId } = useDayPage();
  return useQuery(trpc.decisions.get.queryOptions({ projectId, id: matter.decision.decisionId }));
};

/** A decision that has reached the day it is looked back on: what was asked, what was chosen, and why. */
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

/** How it turned out: four equal answers. A decision that was not as expected leaves a lesson to confirm. */
export function TurnedOut({ matter }: { matter: LookBackMatter }) {
  const { layout } = useLook();
  const { acts, visit, say } = useDayPage();
  const read = useDecision(matter);
  const { did, chosen, error } = visit.of(matter.key);
  const version = read.data?.decision.version;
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
        <Answers
          label={say.look.question}
          answers={DECISION_OUTCOMES.map((id) => ({ id, words: say.look.outcomes[id] }))}
          chosen={chosen as (typeof DECISION_OUTCOMES)[number] | null}
          onAnswer={(turned) => {
            if (version === undefined) return;
            void visit.act(
              matter.key,
              async () => {
                await acts.outcome(matter.decision.decisionId, version, turned);
                return { words: say.turnedOut(say.look.outcomes[turned]) };
              },
              turned,
            );
          }}
        />
      )}
    </>
  );
}
