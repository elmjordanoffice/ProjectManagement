/**
 * A date from a clause that no fact stands behind (docs/living-plans.md 4.2), such as the days to assess a change: the
 * manager finds the clause, chooses the sentence that sets the time, and confirms what code read in it. The sentence is
 * kept as a quote, word for word.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { clausePlace, formatNumber, interpolate, type Locale } from '@almodeer/i18n';
import { Act, Acts, Choices, Field, Go, Loading, NotLoaded, NotSaved, Panel, Quote, Row, Rows, useFound, useLook, Words } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import type { Proposal } from '../living/data';
import { passagesFor, retryFailed, sentencesOf } from '../living/rules';
import { useDocuments } from '../screens/hooks';
import { useSession } from '../state/session';
import { quotedIn } from './quoted';
import { ClauseRuleEditor, useRefusal } from './RulePanel';

/** A clause that was chosen, with its whole text. */
export interface Picked {
  id: string;
  clauseRef: string | null;
  heading: string | null;
  text: string;
  language: Locale;
  documentTitle: string;
}
interface Read {
  quote: string;
  reading: { proposal: Proposal['proposal']['rule']; unread: string[]; conflict: Proposal['proposal']['conflict'] };
}

export function FromClausePanel({ onClose }: { onClose: () => void }) {
  const { m, locale } = useLook();
  const c = m.dates.clause;
  const client = useTRPCClient();
  const refusal = useRefusal();
  const { project } = useSession();
  const [passage, setPassage] = useState<Picked | null>(null);
  const [sentence, setSentence] = useState<string | null>(null);
  const [read, setRead] = useState<Read | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const place = passage ? (clausePlace(locale, passage.clauseRef, passage.documentTitle) ?? c.opening) : '';
  const again = () => {
    setRead(null);
    setSentence(null);
    setPassage(null);
    setFailed(null);
  };

  const use = async () => {
    if (!passage || !sentence || !project) return;
    setBusy(true);
    setFailed(null);
    try {
      const { quote, reading } = await client.dates.fromClause.query({ projectId: project.id, passageId: passage.id, quote: sentence });
      setRead({ quote, reading: { proposal: reading.proposal, unread: reading.unread, conflict: reading.conflict } });
    } catch (error) {
      setFailed(error);
    } finally {
      setBusy(false);
    }
  };

  if (passage && read) {
    return (
      <ClauseRuleEditor
        title={c.title}
        quote={read.quote}
        passageId={passage.id}
        about={`clause ${passage.id} ${sentencesOf(passage.text).indexOf(sentence ?? '')}`}
        reading={read.reading}
        top={
          <View>
            <Words as="note" tone="mute">
              {place}
            </Words>
            <Quote of={quotedIn(passage.text, read.quote, passage.language)} />
          </View>
        }
        back={{ words: c.otherClause, onPress: again }}
        onClose={onClose}
      />
    );
  }
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={c.title}
      foot={
        passage ? (
          <>
            <Acts>
              <Go waiting={busy} notYet={sentence ? null : c.chooseSentence} onPress={() => void use()}>
                {c.useSentence}
              </Go>
              <Act onPress={again}>{c.otherClause}</Act>
            </Acts>
            {failed ? <NotSaved error={failed} why={refusal(failed)} /> : null}
          </>
        ) : undefined
      }
    >
      {passage ? (
        <View style={{ gap: 12 }}>
          <Words weight="600">{place}</Words>
          <Choices label={c.chooseSentence} choices={sentencesOf(passage.text).map((s) => ({ id: s, words: s }))} chosen={sentence} onChoose={setSentence} />
        </View>
      ) : (
        <Passages note={c.body} onPick={setPassage} />
      )}
    </Panel>
  );
}

const OPENING = 140;
/** A clause's first words, ended at a word where there are more. */
function opening({ heading, text }: Picked): string {
  const words = `${heading ? `${heading}. ` : ''}${text.replace(/\s+/g, ' ').trim()}`;
  return words.length <= OPENING ? words : `${words.slice(0, OPENING).replace(/\s+\S*$/, '')}…`;
}

interface PassagesProps {
  /** What one is chosen for. */
  note?: string;
  onPick: (p: Picked) => void;
}

/** The clauses of every document the manager can read. */
export function Passages(props: PassagesProps) {
  const { m } = useLook();
  const trpc = useTRPC();
  const documents = useDocuments();
  const readable = (documents.data ?? []).filter((d) => d.access === 'content' && d.status === 'parsed');
  const docs = useQueries({ queries: readable.map((d) => trpc.projects.document.queryOptions({ documentId: d.id })) });
  const all = useMemo(
    () => docs.flatMap((q) => (q.data ? q.data.passages.map((p): Picked => ({ id: p.id, clauseRef: p.clauseRef, heading: p.heading, text: p.text, language: q.data!.language, documentTitle: q.data!.title })) : [])),
    [docs],
  );
  if (documents.isPending || docs.some((q) => q.isPending)) return <Loading blocks={[{ kind: 'rows', count: 6 }]} />;
  const failed = documents.error ?? docs.find((q) => q.error)?.error;
  if (failed) return <NotLoaded error={failed} onRetry={() => retryFailed([documents, ...docs])} />;
  if (all.length === 0) return <Words tone="mute">{m.dates.clause.noPassages}</Words>;
  return <PassageList all={all} {...props} />;
}

/** Clauses by number and opening words, with a field to find one. */
export function PassageList({ all, note, onPick }: PassagesProps & { all: readonly Picked[] }) {
  const { m, locale } = useLook();
  const c = m.dates.clause;
  const [filter, setFilter] = useState('');
  const { shown, matched } = passagesFor(all, filter);
  useFound(filter.trim(), matched);
  return (
    <View style={{ gap: 12 }}>
      {note ? (
        <Words as="note" tone="mute">
          {note}
        </Words>
      ) : null}
      <Field label={c.filter} kind="search" value={filter} onChange={setFilter} focused />
      {shown.length === 0 ? <Words tone="mute">{c.noMatch}</Words> : null}
      <Rows label={c.chooseClause}>
        {shown.map((p) => (
          <Row
            key={p.id}
            plain
            name={<Words weight="500">{clausePlace(locale, p.clauseRef, p.documentTitle) ?? c.opening}</Words>}
            note={<Words as="note" tone="mute" record>{opening(p)}</Words>}
            open={{ onPress: () => onPick(p) }}
          />
        ))}
      </Rows>
      {matched > shown.length ? (
        <Words as="note" tone="mute">
          {interpolate(c.more, { shown: formatNumber(locale, shown.length), count: formatNumber(locale, matched) })}
        </Words>
      ) : null}
    </View>
  );
}
