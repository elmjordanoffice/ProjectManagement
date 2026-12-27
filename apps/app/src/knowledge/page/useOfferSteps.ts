/**
 * What a manager makes of a lesson that fits the open project. An answer is given once and stays. An owner is given to the
 * record the lesson speaks of, and its advice to a risk that is here already; both can be taken back.
 */
import { useMutation } from '@tanstack/react-query';
import { interpolate, isolateName, knowledgePageWords } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { useRefreshKnowledge } from '../data';
import { withAdvice, withoutAdvice, type Touch } from './ways';

export type Answered = 'useful' | 'not_relevant';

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
      await lessons.answer.mutate({ projectId: project!.id, lessonId, answer });
    },
    onSuccess: async (_, answer) => {
      onAnswered?.();
      await refresh();
      say.success({ useful: w.told.useful, not_relevant: w.told.notHere }[answer]);
    },
    meta: { saysWhy: true },
  });
}

/** A record as it is then, with this and nothing else of it changed. */
function useCorrected() {
  const { registers } = useTRPCClient();
  return async (entryId: string, to: { ownerPersonId?: string | null; response?: (was: string) => string }) => {
    const { entry: e } = await registers.entry.query({ entryId });
    const was = String((e.fields as { response?: unknown }).response ?? '');
    const response = to.response ? to.response(was) : was;
    if (to.response && response === was) return false;
    await registers.correct.mutate({
      entryId: e.id,
      version: e.version,
      entry: { title: e.title, description: e.description, ownerPersonId: to.ownerPersonId === undefined ? (e.owner?.id ?? null) : to.ownerPersonId, namedPersonIds: e.named.map((p) => p.id), reviewOn: e.reviewOn, sharing: e.sharing },
      fields: { ...e.fields, ...(to.response ? { response } : {}) },
      status: e.status,
      closedOn: e.closedOn,
    });
    return true;
  };
}

/** The lesson's advice goes to a risk that is here already, after what that says, and the lesson is kept for this project. */
export function useAddAdvice(lessonId: string, projectId: string, advice: string, onAdded: () => void) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale).risk;
  const { lessons } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const corrected = useCorrected();
  const say = useSaid();
  const did = useDid();
  const answer = () => lessons.answer.mutate({ projectId, lessonId, answer: 'useful' });
  const add = async (entryId: string) => {
    const wrote = await corrected(entryId, { response: (was) => withAdvice(was, advice) });
    await answer();
    return wrote;
  };
  return useMutation({
    mutationFn: add,
    onSuccess: async (wrote, entryId) => {
      onAdded();
      const back = async () => {
        // What stood there before this press stays.
        if (wrote) await corrected(entryId, { response: (was) => withoutAdvice(was, advice) });
        await lessons.takeBack.mutate({ projectId, lessonId });
        await refresh();
      };
      say.success(w.added, { label: m.plan.undo, run: did(w.added, back, () => add(entryId).then(refresh)) });
      await refresh();
    },
    meta: { saysWhy: true },
  });
}

export function useGiveOwner(of: Touch) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale);
  const refresh = useRefreshKnowledge();
  const corrected = useCorrected();
  const say = useSaid();
  const did = useDid();
  const put = async (ownerPersonId: string | null) => {
    await corrected(of.entryId, { ownerPersonId });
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
