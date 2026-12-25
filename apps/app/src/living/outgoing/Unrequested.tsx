/**
 * An accepted delivery whose payment nothing asks for: why that is, and the way to a request. Code drafts it from the
 * contract as it stands now, and the project manager reads it before it goes anywhere.
 */
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { interpolate, outgoingPageWords, personName } from '@almodeer/i18n';
import { Acts, NotSaved, Second, useLook, useTell, Words } from '../../kit';
import { freshen } from '../../lib/freshen';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useSession } from '../../state/session';
import type { Delivery } from '../data';
import { SumAnswers, type Sum } from './SumAnswers';
import { NotGiven, useWhyNot } from './useOutgoingPage';

interface UnrequestedProps {
  of: NonNullable<Delivery['unrequested']>;
  /** Whether the project manager is the one who reads it, and otherwise their name, where it is known. */
  isManager: boolean;
  manager?: string | null;
  /** Its number, unless two people asked at once. What was read has been read again by then. */
  onDrafted: (id: string | null) => void;
}

export function Unrequested({ of, isManager, manager = null, onDrafted }: UnrequestedProps) {
  const { m, locale } = useLook();
  const words = outgoingPageWords(locale);
  const w = words.none;
  const { two } = words.note;
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const tell = useTell();
  const whyNot = useWhyNot();
  const { project } = useSession();
  const readOnly = !!project?.archivedOn;
  const draft = useMutation({
    mutationFn: async (method: Sum | null) => {
      const made = await client.payments.fromAcceptance.mutate({ acceptanceId: of.acceptanceId, method: method ?? undefined });
      if (!made.ok) throw new NotGiven(made.problem);
      return made.id;
    },
    meta: { saysWhy: true },
    onSuccess: async (id) => {
      await freshen(qc, [trpc.acceptance.pathFilter(), trpc.outgoing.pathFilter(), trpc.contractPage.pathFilter(), trpc.dates.pathFilter()]);
      void freshen(qc, [trpc.shelf.pathFilter(), trpc.archive.pathFilter(), trpc.matters.pathFilter(), trpc.readiness.pathFilter()]);
      tell(w.drafted);
      onDrafted(id);
    },
  });
  const failed = draft.error ? <NotSaved error={draft.error} why={whyNot(draft.error)} /> : null;
  if (of.problem === 'choose_method')
    return (
      <View style={{ gap: 4 }}>
        <Words weight="600">{two.title}</Words>
        <Words as="note" tone="mute" style={{ marginBottom: 6 }}>
          {isManager ? two.body : manager ? interpolate(two.waits, { name: personName(locale, manager) }) : two.waitsAnyone}
        </Words>
        {isManager && !readOnly && of.choice ? <SumAnswers choice={of.choice} chosen={draft.isPending ? draft.variables : null} onAnswer={(sum) => draft.mutate(sum)} /> : null}
        {failed}
      </View>
    );
  if (of.problem)
    return (
      <Words as="note" weight="600">
        {interpolate(w.why, { reason: m.payment.problems[of.problem] })}
      </Words>
    );
  // To cancel one was the project manager's decision, and so is a new one.
  if (readOnly || (of.cancelled !== null && !isManager)) return null;
  return (
    <View style={{ gap: 8 }}>
      <Acts>
        <Second waiting={draft.isPending} onPress={() => draft.mutate(null)}>
          {of.cancelled === null ? w.draft : w.again}
        </Second>
      </Acts>
      {failed}
    </View>
  );
}
