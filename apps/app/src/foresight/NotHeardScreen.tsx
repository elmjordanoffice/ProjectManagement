/**
 * Run → Not heard yet «لم يصلنا بعد» (docs/foresight.md section 8; decisions E100 to E103): the records
 * we expected word on by now, the soonest needed first, a party's own records beneath its line. For
 * the project manager and the co-manager; anyone else is sent to Run's home. Every line names a
 * record and the date of the last word on it, never a person, and the page has no filter, sort or
 * group by person: the only narrowing is to one party, as the stakeholders ring's "Parties gone quiet"
 * opens it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useTaskSheet } from '../plan/TaskSheet';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { CheckCircleIcon } from '../ui/icons';
import { MoreActions } from '../ui/MoreActions';
import { askedText, lineSentence, useNotHeard, useNotHeardActions, type NotHeardLine } from './data';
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
  if (!query.data) return <ErrorState onRetry={() => void query.refetch()} detail={query.error?.message} />;

  const all = query.data.lines;
  // Opened from "Parties gone quiet": that party's line and the records beneath it.
  const party = params.party ? `party:${params.party}` : null;
  const lines = party ? all.filter((l) => l.key === party || l.parentKey === party) : all;
  const top = lines.filter((l) => l.parentKey === null);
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
    const askLabel = l.ask === 'party' ? w.actions.prepareMessage : w.actions.askForWord;
    return (
      <View
        key={l.key}
        role="listitem"
        style={{ gap: space[2], paddingVertical: space[3], paddingStart: nested ? space[5] : 0, borderTopWidth: nested ? 1 : 0, borderColor: t.c.line }}
      >
        {l.kind !== 'party' ? (
          <Text variant="body" weight="600" autoDirection>
            {l.name}
          </Text>
        ) : null}
        <Text variant={l.kind === 'party' ? 'headline' : 'body'} weight={l.kind === 'party' ? '600' : '400'} tone={l.kind === 'party' ? undefined : 'muted'} autoDirection>
          {lineSentence(t.m, t.locale, l, nested)}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
          {asked ? <Tag label={asked} outline /> : null}
          {l.messageId ? <Button size="small" variant="quiet" label={w.actions.openMessage} onPress={() => setMessage(l.messageId)} /> : null}
          {/* Beneath a party's line, word is asked of the party once, from its own line. */}
          {l.ask && !l.asked && !(nested && l.ask === 'party') ? (
            <Button
              size="small"
              label={askLabel}
              aria-label={interpolate(t.m.common.rowAction, { action: askLabel, label: l.name })}
              onPress={() => void ask(l)}
              loading={actions.ask.isPending && actions.ask.variables === l.key}
            />
          ) : null}
          {l.kind === 'commitment' ? <Button size="small" variant="quiet" label={w.actions.openTask} onPress={() => sheet.open(l.recordId)} /> : null}
          <MoreActions
            label={interpolate(w.actions.more, { name: l.name })}
            actions={[
              { key: 'heard', label: w.actions.heard, icon: CheckCircleIcon, onPress: () => setAnswering({ line: l, answer: 'heard' }) },
              { key: 'not_needed', label: w.actions.notNeeded, onPress: () => setAnswering({ line: l, answer: 'not_needed' }) },
            ]}
          />
        </View>
      </View>
    );
  };

  const sentence = lines.length === 0 ? w.emptyTitle : pluralise(t.locale, w.sentence, lines.length);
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
      {party ? <Button variant="quiet" label={w.actions.showAll} onPress={() => router.setParams({ party: undefined })} /> : null}
      <Sheet
        open={answering !== null}
        onClose={() => setAnswering(null)}
        title={answering?.answer === 'heard' ? w.sheet.heardTitle : w.sheet.notNeededTitle}
        description={answering?.answer === 'heard' ? w.sheet.heardBody : w.sheet.notNeededBody}
        footer={<Button variant="primary" label={w.sheet.save} disabled={note.trim().length === 0} loading={actions.answer.isPending} onPress={() => void save()} />}
      >
        {answering ? (
          <View style={{ gap: space[3] }}>
            <Text variant="body" autoDirection>
              {lineSentence(t.m, t.locale, answering.line, false)}
            </Text>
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
