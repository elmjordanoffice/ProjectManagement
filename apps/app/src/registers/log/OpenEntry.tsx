import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import type { RiskPageWords } from '@almodeer/i18n';
import { ClauseSources } from '../../contract/clauses';
import { Act, Acts, Done, useLook } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { useEntry, useGaps, useRefreshRegisters, type Entry } from '../data';
import { Dated, Does, Rated, Record, Stands, Tied, type SaidNow } from './EntryBody';
import { askedOf, EntryTop } from './EntryTop';
import { Failed } from './Part';
import { Proposed } from './Proposed';
import { gapsIn } from './SmallPanels';
import type { EntryChanges, LogPage } from './useLog';
import { dateOf } from './view';

/** What an open entry asks the page to open beside itself. */
export type Beside = 'give' | 'aside' | 'comments' | 'correct' | 'gaps';

/** Turns an issue into a decision to be made, and opens it. */
function useDecide(e: Entry) {
  const client = useTRPCClient();
  const router = useRouter();
  const refresh = useRefreshRegisters();
  const { locale } = useLook();
  const { project } = useSession();
  return useMutation({
    meta: { saysWhy: true },
    mutationFn: () => client.decisions.fromIssue.mutate({ projectId: project!.id, entryId: e.id, language: locale }),
    onSuccess: async ({ id }) => {
      await refresh();
      router.push(`/plan/decisions/${id}` as Href);
    },
  });
}

/** One entry, open on its page: what comes next, what is done about it, where it stands, and what it is tied to. */
export function OpenEntry({ page, e, w, changes, justAdded, onUndoAdd, onBeside, onOpen, onTask }: {
  page: LogPage;
  e: Entry;
  w: RiskPageWords;
  changes: EntryChanges;
  /** It was added on this visit, so it can still be taken back. */
  justAdded: string | null;
  onUndoAdd: () => void;
  onBeside: (what: Beside) => void;
  onOpen: (id: string) => void;
  onTask: ((id: string) => void) | null;
}) {
  const { layout } = useLook();
  const [said, setSaid] = useState<SaidNow | null>(null);
  const detail = useEntry(e.id);
  const decide = useDecide(e);
  const gaps = useGaps();
  const date = dateOf(e, page.log);
  const draft = e.state === 'draft';
  const lacks = page.edits ? gapsIn(gaps.data, e.id).length : 0;
  const acts = [
    ...(page.edits ? [{ words: w.correct, onPress: () => onBeside('correct') }] : []),
    ...(page.edits && !draft ? [{ words: w.aside, onPress: () => onBeside('aside') }] : []),
    ...(!draft ? [{ words: w.comments, onPress: () => onBeside('comments') }] : []),
    ...(page.edits && !draft && e.kind === 'issue' && e.open ? [{ words: w.decide, onPress: () => !decide.isPending && decide.mutate() }] : []),
    ...(lacks ? [{ words: w.gapsOf(lacks), onPress: () => onBeside('gaps') }] : []),
  ];
  const asks = askedOf({ page, e, date });
  const of = { page, e, w };
  const changing = { ...of, changes };
  return (
    <ClauseSources>
      {justAdded ? (
        <View style={{ marginBottom: 12 }}>
          <Done words={justAdded} undo={onUndoAdd} landing={`added:${e.id}`} />
        </View>
      ) : null}
      <EntryTop {...changing} date={date} onGive={() => onBeside('give')} onAside={() => onBeside('aside')} menu={layout === 'phone' || !acts.length ? [] : [acts]} />
      <Proposed {...changing} />
      <Does {...of} onGive={asks.waited || asks.question ? () => onBeside('give') : null} />
      {draft ? null : <Stands {...changing} said={said} onSaid={setSaid} />}
      {e.kind === 'risk' ? <Rated key={`rated:${e.id}`} {...changing} /> : null}
      <Dated key={`dated:${e.id}`} {...changing} date={date} />
      <Tied {...of} onOpen={onOpen} onTask={onTask} />
      <Record {...of} detail={detail.data} />
      {acts.length ? (
        <View style={{ marginTop: 40 }}>
          <Acts>
            {acts.map((a) => (
              <Act small key={a.words} onPress={a.onPress}>
                {a.words}
              </Act>
            ))}
          </Acts>
          <Failed error={decide.error} w={w} />
        </View>
      ) : null}
    </ClauseSources>
  );
}
