/**
 * Run → Not heard yet «لم يصلنا بعد» (docs/foresight.md section 8; decisions E100 to E103): the records
 * we expected word on by now, the soonest needed first, a party's own records beneath its line. For
 * the project manager and the co-manager; anyone else is sent to Run's home. Every line names a
 * record once, the date of the last word on it and the date it is needed by, "Overdue" beside any
 * that has passed, never a person, and the page has no filter, sort or group by person: the only
 * narrowing is to one party, as the stakeholders ring's "Parties gone quiet" opens it. Each line's
 * three answers are buttons with their words, a fingertip tall on a touch screen (section 8.3).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { notHeardAlone, notHeardCount } from '@almodeer/domain';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useTaskSheet } from '../plan/TaskSheet';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Sheet, Status, Tag, Text, TextField, useToast } from '../ui';
import { CheckCircleIcon } from '../ui/icons';
import { useNotHeard, useNotHeardActions, type NotHeardLine } from './data';
import { askedText, lineWords } from './lines';
import { MessageSheet } from './MessageSheet';

type Answering = { line: NotHeardLine; answer: 'heard' | 'not_needed' };

export function NotHeardScreen() {
  const t = useTheme();
  const w = t.m.notHeard;
  const router = useRouter();
  const sheet = useTaskSheet();
  const toast = useToast();
  const { projectRole } = useSession();
  const { managing, query } = useNotHeard();
  const actions = useNotHeardActions();
  const params = useLocalSearchParams<{ party?: string }>();
  const [answering, setAnswering] = useState<Answering | null>(null);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  if (!managing) return <Redirect href={'/run' as Href} />;
  if (query.isPending) return <PageSkeleton rows={4} />;
  if (!query.data) return <ErrorState message={w.loadError} onRetry={() => void query.refetch()} detail={query.error?.message} />;

  const today = query.data.today;
  const all = query.data.lines;
  // Opened from "Parties gone quiet": that party's line and the records beneath it.
  const party = params.party ? `party:${params.party}` : null;
  // A party with no line any more filters nothing: the page never says that nothing waits while other lines do.
  const only = party && all.some((l) => l.key === party) ? party : null;
  const lines = only ? all.filter((l) => l.key === only || l.parentKey === only) : all;
  const top = notHeardAlone(lines);
  const under = (key: string) => lines.filter((l) => l.parentKey === key);

  const ask = async (l: NotHeardLine) => {
    try {
      const done = await actions.ask.mutateAsync(l.key);
      if (done.outgoingId) {
        setMessage(done.outgoingId);
        toast.success(projectRole === 'manager' ? w.askedParty : w.askedCoManager);
      } else toast.success(w.askedOwners);
    } catch (e) {
      toast.error(errorCode(e) === 'BAD_REQUEST' ? w.alreadyAsked : w.failed);
    }
  };

  const save = async () => {
    if (!answering || note.trim().length === 0) return;
    try {
      await actions.answer.mutateAsync({ key: answering.line.key, answer: answering.answer, note: note.trim() });
      setAnswering(null);
      setNote('');
      toast.success(w.saved);
    } catch {
      toast.error(w.failed);
    }
  };

  const row = (l: NotHeardLine, nested: boolean) => {
    const asked = askedText(t.m, t.locale, l);
    const words = lineWords(t.m, t.locale, l, nested, today);
    const askLabel = l.ask === 'party' ? w.actions.prepareMessage : w.actions.askForWord;
    // Each answer names its line for a screen reader: "We heard; nothing to record: Qamar Health Cluster".
    const on = (action: string) => interpolate(w.actions.on, { action, name: l.name });
    return (
      <View
        key={l.key}
        role="listitem"
        style={{ gap: space[2], paddingVertical: space[3], paddingStart: nested ? space[5] : 0, borderTopWidth: nested ? 1 : 0, borderColor: t.c.line }}
      >
        {words.title ? (
          <Text variant="body" weight="600" autoDirection>
            {words.title}
          </Text>
        ) : null}
        <Text variant={l.kind === 'party' ? 'headline' : 'body'} weight={l.kind === 'party' ? '600' : '400'} tone={l.kind === 'party' ? undefined : 'muted'} autoDirection>
          {words.sentence}
        </Text>
        {words.overdue || asked ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
            {words.overdue ? <Status tone="red" label={w.overdue} /> : null}
            {asked ? <Tag label={asked} outline /> : null}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
          {/* Beneath a party's line, word is asked of the party once, from its own line. */}
          {l.ask && !l.asked && !(nested && l.ask === 'party') ? (
            <Button size="small" variant="secondary" label={askLabel} aria-label={on(askLabel)} onPress={() => void ask(l)} loading={actions.ask.isPending && actions.ask.variables === l.key} />
          ) : null}
          <Button size="small" variant="secondary" label={w.actions.heard} aria-label={on(w.actions.heard)} onPress={() => setAnswering({ line: l, answer: 'heard' })} />
          <Button size="small" variant="secondary" label={w.actions.notNeeded} aria-label={on(w.actions.notNeeded)} onPress={() => setAnswering({ line: l, answer: 'not_needed' })} />
          {l.messageId ? <Button size="small" variant="quiet" label={w.actions.openMessage} onPress={() => setMessage(l.messageId)} /> : null}
          {l.kind === 'commitment' ? <Button size="small" variant="quiet" label={w.actions.openTask} aria-label={on(w.actions.openTask)} onPress={() => sheet.open(l.recordId)} /> : null}
        </View>
      </View>
    );
  };

  const sentence = lines.length === 0 ? w.emptyTitle : pluralise(t.locale, w.sentence, notHeardCount(lines));
  const answered = answering ? lineWords(t.m, t.locale, answering.line, answering.line.parentKey !== null, today) : null;
  return (
    <View>
      <PageHeader compact title={w.title} fact={formatDate(t.locale, query.data.today, 'full')} subtitle={w.explainer} />
      <Text variant="title2" role="status" style={{ marginBottom: space[5] }}>
        {sentence}
      </Text>
      {lines.length === 0 ? (
        <EmptyState icon={CheckCircleIcon} title={w.emptyTitle} body={w.emptyBody} />
      ) : (
        <View role="list" style={{ gap: space[3] }}>
          {top.map((l) => (
            <Card key={l.key} padding={space[4]}>
              {row(l, false)}
              {l.kind === 'party' ? under(l.key).map((c) => row(c, true)) : null}
            </Card>
          ))}
        </View>
      )}
      {only ? <Button variant="quiet" label={w.actions.showAll} onPress={() => router.setParams({ party: undefined })} /> : null}
      <Sheet
        open={answering !== null}
        onClose={() => setAnswering(null)}
        title={answering?.answer === 'heard' ? w.sheet.heardTitle : w.sheet.notNeededTitle}
        description={answering?.answer === 'heard' ? w.sheet.heardBody : w.sheet.notNeededBody}
        footer={<Button variant="primary" label={w.sheet.save} disabled={note.trim().length === 0} loading={actions.answer.isPending} onPress={() => void save()} />}
      >
        {answering ? (
          <View style={{ gap: space[3] }}>
            {/* The line as it reads on the page: its record's name, then its sentence, each in its own direction. */}
            <View style={{ gap: 2 }}>
              {answered?.title ? (
                <Text variant="body" weight="600" autoDirection>
                  {answered.title}
                </Text>
              ) : null}
              <Text variant="body" tone={answered?.title ? 'muted' : undefined} autoDirection>
                {answered?.sentence}
              </Text>
            </View>
            <TextField
              label={answering.answer === 'heard' ? w.sheet.heardLabel : w.sheet.notNeededLabel}
              value={note}
              onChangeText={setNote}
              maxLength={500}
              multiline
              autoFocus
            />
          </View>
        ) : null}
      </Sheet>
      <MessageSheet id={message} today={query.data.today} onClose={() => setMessage(null)} />
    </View>
  );
}
