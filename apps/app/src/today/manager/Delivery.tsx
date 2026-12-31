import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import { clauseLabel, taskPanelWords } from '@almodeer/i18n';
import { useLook, Words, type SecondProps } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useDayPage } from '../day';
import { RecordTile, type Placed } from './Record';

type DeliveryMatter = Extract<Matter, { kind: 'delivery' }>;

/** A delivery whose review ended without an answer: it is counted as accepted, where a clause says that silence is, or what they said is written down, in the task's own panel over the page. */
export function DeliveryTile({ matter, place }: { matter: DeliveryMatter; place: Placed }) {
  const { locale } = useLook();
  const { acts, answerFor, hand, openTask, say, today, visit } = useDayPage();
  const { taskId, taskName } = matter.delivery;
  const { data, isError } = useQuery(useTRPC().acceptance.forTask.queryOptions({ taskId }));
  const w = taskPanelWords(locale, today).path;
  const opens = (at: 'count' | 'record', children: string): SecondProps => ({
    ...answerFor(taskId, at, (given, drafted) => {
      const record = acts.partyAnswered(given);
      void visit.act(matter.key, async () => {
        const undo = await record();
        return { words: hand.answeredFor(given.answer.kind, taskName, drafted), ...(undo ? { undo } : {}) };
      });
    }),
    children,
    waiting: !data,
    landing: matter.key,
  });
  const silence = data?.delivery?.actions.countAsAccepted ? data.delivery.silence : null;
  const party = data?.task.partyName ?? null;
  return (
    <RecordTile
      matter={matter}
      place={place}
      acts={isError && !data ? [] : [...(silence ? [opens('count', w.count)] : []), opens('record', w.record)]}
      record={{ ...openTask(taskId), words: say.matter.openTask }}
      error={visit.of(matter.key).error}
    >
      {party ? <Words tone="mute">{hand.noAnswer(party)}</Words> : null}
      {silence ? (
        <Words as="note" tone="mute" style={{ marginTop: 6 }}>
          {[w.form.clause, silence.clause && clauseLabel(locale, silence.clause)].filter(Boolean).join(' · ')}
        </Words>
      ) : null}
    </RecordTile>
  );
}
