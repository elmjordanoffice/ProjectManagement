/**
 * What a manager makes of a lesson that fits the open project. An answer is given once and stays. An owner is given to the
 * record the lesson speaks of, and can be taken back.
 */
import { useMutation } from '@tanstack/react-query';
import { interpolate, isolateName, knowledgePageWords } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { useRefreshKnowledge } from '../data';
import type { Touch } from './ways';

export type Answered = 'useful' | 'not_relevant' | 'made_risk';

/** `onAnswered`: the lesson has its answer, so the page that shows it keeps it where it stands. */
export function useAnswer(lessonId: string, onAnswered?: () => void) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale);
  const { lessons } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const say = useSaid();
  const { project } = useSession();
  return useMutation({
    mutationFn: async (answer: Answered) => {
      const of = { projectId: project!.id, lessonId };
      await (answer === 'made_risk' ? lessons.makeRisk.mutate(of) : lessons.answer.mutate({ ...of, answer }));
    },
    onSuccess: async (_, answer) => {
      onAnswered?.();
      await refresh();
      say.success({ made_risk: w.did.made, useful: w.told.useful, not_relevant: w.told.notHere }[answer]);
    },
    meta: { saysWhy: true },
  });
}
export type Answer = ReturnType<typeof useAnswer>;

export function useGiveOwner(of: Touch) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale);
  const { registers } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const say = useSaid();
  const did = useDid();
  /** The record as it is then, with this owner and nothing else changed. */
  const put = async (ownerPersonId: string | null) => {
    const { entry: e } = await registers.entry.query({ entryId: of.entryId });
    await registers.correct.mutate({
      entryId: e.id,
      version: e.version,
      entry: { title: e.title, description: e.description, ownerPersonId, namedPersonIds: e.named.map((p) => p.id), reviewOn: e.reviewOn, sharing: e.sharing },
      fields: { ...e.fields },
      status: e.status,
      closedOn: e.closedOn,
    });
    await refresh();
  };
  return useMutation({
    mutationFn: ({ id }: { id: string; name: string }) => put(id),
    onSuccess: (_, { id, name }) => {
      const said = interpolate(w.did[of.kind], { name: isolateName(locale, name) });
      say.success(said, { label: m.plan.undo, run: did(said, () => put(of.owner?.personId ?? null), () => put(id)) });
    },
    meta: { saysWhy: true },
  });
}
