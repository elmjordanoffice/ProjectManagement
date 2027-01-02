import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { interpolate, madeWords, type RiskPageWords } from '@almodeer/i18n';
import { ClauseSources } from '../../contract/clauses';
import { SaidOf, useSaidOf } from '../../conversation/SaidOf';
import { Act, Acts, Done, useLook } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { useEntry, useGaps, useRefreshRegisters, type Entry } from '../data';
import { Dated, Does, Rated, Record, Stands, Tied, type SaidNow } from './EntryBody';
import { askedOf, EntryTop } from './EntryTop';
import { Failed, Part } from './Part';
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
  const atPress = useGoOn();
  const refresh = useRefreshRegisters();
  const { locale } = useLook();
  const { project } = useSession();
  return useMutation({
    meta: { saysWhy: true },
    mutationFn: () => client.decisions.fromIssue.mutate({ projectId: project!.id, entryId: e.id, language: locale }),
    onMutate: atPress,
    onSuccess: async ({ id }, _given, goOn) => {
      await refresh();
      goOn(() => router.push(`/run/decisions/${id}` as Href), madeWords(locale).decision);
    },
  });
}

/** One entry, open on its page: what comes next, what is done about it, where it stands, and what it is tied to. */
export function OpenEntry({ page, e, w, changes, justAdded, undoFailed, onUndoAdd, onBeside, onOpen, onStay, onTask }: {
  page: LogPage;
  e: Entry;
  w: RiskPageWords;
  changes: EntryChanges;
  /** It was added on this visit, so it can still be taken back. */
  justAdded: string | null;
  /** Why it couldn't be taken back. */
  undoFailed: unknown;
  onUndoAdd: () => void;
  onBeside: (what: Beside) => void;
  onOpen: (id: string) => void;
  /** Keeps this entry open while a press moves it to another place in the list. */
  onStay: () => void;
  onTask: ((id: string) => void) | null;
}) {
  const { layout } = useLook();
  const [said, setSaid] = useState<SaidNow | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const detail = useEntry(e.id);
  const decide = useDecide(e);
  const gaps = useGaps();
  const talk = useSaidOf({ type: 'register_entry', id: e.id });
  const date = dateOf(e, page.log);
  // The page asks whether it held as its headline, so the answers stand there, and what was answered stays in their place.
  const [asked, setAsked] = useState(e.asksIfHeld);
  if (e.asksIfHeld && !asked) setAsked(true);
  const above = (e.asksIfHeld && e.canSetStatus) || (asked && !!said);
  const draft = e.state === 'draft';
  const issue = detail.data?.links.find((l) => l.relation === 'became' && l.direction === 'to')?.recordId;
  const waits = issue && page.log.drafts.some((x) => x.id === issue) ? { onOpen: () => onOpen(issue) } : null;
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
  const confirm = () => {
    if (changes.confirm.isPending) return;
    onStay();
    changes.confirm.mutate({ of: e }, { onSuccess: () => setConfirmed(true) });
  };
  const changing = { ...of, changes };
  return (
    <ClauseSources>
      {justAdded ? (
        <View style={{ marginBottom: 12 }}>
          <Done words={justAdded} undo={onUndoAdd} landing={`added:${e.id}`} />
          <Failed error={undoFailed} w={w} />
        </View>
      ) : null}
      {/* Its number comes with the entry itself, once it is one. */}
      {confirmed && !draft ? (
        <View style={{ marginBottom: 12 }}>
          <Done words={interpolate(w.confirmed, { label: e.label ?? '' })} landing={`confirm:${e.id}`} />
        </View>
      ) : null}
      <EntryTop {...changing} date={date} onGive={() => onBeside('give')} onAside={() => onBeside('aside')} onConfirm={confirm} answers={above ? <Stands {...changing} said={said} onSaid={setSaid} became={waits} asked /> : null} menu={layout === 'phone' || !acts.length ? [] : [acts]} />
      <Proposed {...changing} />
      <Does {...of} onGive={above || asks.waited || asks.question ? () => onBeside('give') : null} />
      {draft || above ? null : <Stands {...changing} said={said} onSaid={setSaid} became={waits} />}
      {e.kind === 'risk' ? <Rated key={`rated:${e.id}`} {...changing} /> : null}
      <Dated key={`dated:${e.id}`} {...changing} date={date} />
      <Tied {...of} onOpen={onOpen} onTask={onTask} />
      <Record {...of} detail={detail.data} />
      {talk ? (
        <Part title={talk.w.title}>
          <SaidOf key={e.id} of={talk} />
        </Part>
      ) : null}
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
