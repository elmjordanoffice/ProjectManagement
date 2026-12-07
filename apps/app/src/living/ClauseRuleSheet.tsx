/**
 * A date from a clause (docs/living-plans.md 4.3), for a time limit no fact holds, such as the days
 * to assess a change request. The manager chooses the clause, then the sentence that sets the time;
 * that sentence is kept as a quote, word for word, and read by the same closed grammar as a fact.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useDocuments } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, EmptyState, ErrorState, Press, RadioGroup, Sheet, Skeleton, Tag, Text, TextField, useToast } from '../ui';
import { ScrollIcon } from '../ui/icons';
import { livingErrorText, type Proposal } from './data';
import { ProposalNotes, RuleEditor } from './RuleSheet';
import { formFromRule, sentencesOf } from './rules';

/** How many passages the picker lists at once; the filter narrows a long contract. */
const SHOWN = 40;

interface PickedPassage {
  id: string;
  clauseRef: string | null;
  text: string;
  language: 'en' | 'ar';
  documentTitle: string;
}

type Reading = { quote: string; clause: string | null; reading: { proposal: Proposal['proposal']['rule']; unread: string[]; conflict: Proposal['proposal']['conflict'] } };

export function ClauseRuleSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const c = t.m.dates.clause;
  const client = useTRPCClient();
  const toast = useToast();
  const [passage, setPassage] = useState<PickedPassage | null>(null);
  const [sentence, setSentence] = useState<string | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [busy, setBusy] = useState(false);
  const phone = t.layout === 'phone';
  const { project } = useSession();
  const projectId = project?.id ?? null;

  const read = async () => {
    if (!passage || !sentence || !projectId) return;
    setBusy(true);
    try {
      const r = await client.dates.fromClause.query({ projectId, passageId: passage.id, quote: sentence });
      setReading({ quote: r.quote, clause: r.clause, reading: { proposal: r.reading.proposal, unread: r.reading.unread, conflict: r.reading.conflict } });
    } catch (e) {
      toast.error(livingErrorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  if (passage && reading) {
    const p = reading.reading.proposal;
    return (
      <RuleEditor
        title={interpolate(t.m.dates.rule.clauseTitle, { clause: reading.clause ?? t.m.dates.clause.opening })}
        description={t.m.dates.rule.shared}
        initial={formFromRule({ mode: p.mode, offset: p.offset, every: p.every, event: p.event, owedBy: 'other' })}
        base={{ source: 'clause', factId: null }}
        citation={{ passageId: passage.id, quote: reading.quote }}
        top={
          <View style={{ gap: space[3] }}>
            <View style={{ gap: space[2], padding: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}>
              <Text variant="caption" weight="600" tone="muted">
                {t.m.dates.rule.quoteTitle}
              </Text>
              <Text variant="body" lang={passage.language} weight="500" selectable style={{ textDecorationLine: 'underline' }}>
                {reading.quote}
              </Text>
              <Text variant="caption" tone="muted" autoDirection>
                {passage.documentTitle}
              </Text>
            </View>
            <ProposalNotes quotes={null} unread={reading.reading.unread} conflict={reading.reading.conflict} notice={null} />
          </View>
        }
        back={{
          label: c.otherClause,
          onPress: () => {
            setReading(null);
            setSentence(null);
            setPassage(null);
          },
        }}
        onClose={onClose}
      />
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={c.title}
      description={c.body}
      width={560}
      footer={
        passage ? (
          <>
            <Button
              label={c.otherClause}
              variant="quiet"
              block={phone}
              onPress={() => {
                setPassage(null);
                setSentence(null);
              }}
            />
            <Button label={busy ? c.reading : c.useSentence} variant="primary" disabled={!sentence} loading={busy} block={phone} onPress={() => void read()} />
          </>
        ) : (
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
        )
      }
    >
      {passage ? <SentencePicker passage={passage} value={sentence} onChange={setSentence} /> : <PassagePicker onPick={setPassage} />}
    </Sheet>
  );
}

/** The passages of every document the manager can read, by clause number and opening words, with a filter. */
function PassagePicker({ onPick }: { onPick: (p: PickedPassage) => void }) {
  const t = useTheme();
  const c = t.m.dates.clause;
  const trpc = useTRPC();
  const documents = useDocuments();
  const [filter, setFilter] = useState('');
  const readable = (documents.data ?? []).filter((d) => d.access === 'content' && d.status === 'parsed');
  const docs = useQueries({ queries: readable.map((d) => trpc.projects.document.queryOptions({ documentId: d.id })) });
  const loading = documents.isPending || docs.some((q) => q.isPending);
  const failed = documents.isError || docs.some((q) => q.isError);
  const all = useMemo(
    () =>
      docs.flatMap((q) =>
        q.data
          ? q.data.passages.map((p) => ({ id: p.id, clauseRef: p.clauseRef, heading: p.heading, text: p.text, language: q.data!.language, documentTitle: q.data!.title }))
          : [],
      ),
    [docs],
  );
  const needle = filter.trim().toLowerCase();
  const shown = all.filter((p) => !needle || (p.clauseRef ?? '').toLowerCase().startsWith(needle) || p.text.toLowerCase().includes(needle) || (p.heading ?? '').toLowerCase().includes(needle));

  if (loading) {
    return (
      <View style={{ gap: space[3] }} aria-busy>
        <Skeleton width="60%" />
        <Skeleton height={56} />
        <Skeleton height={56} />
      </View>
    );
  }
  if (failed) return <ErrorState onRetry={() => void documents.refetch()} />;
  if (all.length === 0) return <EmptyState icon={ScrollIcon} title={c.chooseClause} body={c.noPassages} />;
  return (
    <View style={{ gap: space[3] }}>
      <TextField label={c.filter} value={filter} onChangeText={setFilter} autoCapitalize="none" autoCorrect={false} />
      <Text variant="footnote" weight="600">
        {c.chooseClause}
      </Text>
      {shown.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {c.noMatch}
        </Text>
      ) : (
        <View role="list" style={{ gap: 2 }}>
          {shown.slice(0, SHOWN).map((p) => {
            const where = p.clauseRef ? interpolate(t.m.documents.clause, { ref: p.clauseRef }) : c.opening;
            const first = (p.heading ? `${p.heading} · ` : '') + p.text.replace(/\s+/g, ' ').slice(0, 140);
            return (
              <View key={p.id} role="listitem">
                {/* Named by what it shows (the clause, the document, the opening words), so the name contains the visible text. */}
                <Press
                  role="button"
                  onPress={() => onPick({ id: p.id, clauseRef: p.clauseRef, text: p.text, language: p.language, documentTitle: p.documentTitle })}
                  ring="inner"
                  style={({ hovered, pressed }) => ({
                    gap: 4,
                    paddingVertical: space[2],
                    paddingHorizontal: space[3],
                    borderRadius: radius.s,
                    minHeight: 44,
                    backgroundColor: pressed ? t.c.fill : hovered ? t.c.surface : 'transparent',
                  })}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
                    <Tag label={where} />
                    <Text variant="caption" tone="muted" autoDirection numberOfLines={1} style={{ flexShrink: 1 }}>
                      {p.documentTitle}
                    </Text>
                  </View>
                  <Text variant="footnote" lang={p.language} numberOfLines={2}>
                    {first}
                  </Text>
                </Press>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** The clause cut into its sentences, each exactly as written; one is chosen. */
function SentencePicker({ passage, value, onChange }: { passage: PickedPassage; value: string | null; onChange: (s: string) => void }) {
  const t = useTheme();
  const c = t.m.dates.clause;
  const sentences = sentencesOf(passage.text);
  const where = passage.clauseRef ? interpolate(t.m.documents.clause, { ref: passage.clauseRef }) : c.opening;
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
        <Tag label={where} />
        <Text variant="caption" tone="muted" autoDirection>
          {passage.documentTitle}
        </Text>
      </View>
      <RadioGroup label={c.chooseSentence} value={value} options={sentences.map((s) => ({ value: s, label: s }))} onChange={onChange} />
    </View>
  );
}
