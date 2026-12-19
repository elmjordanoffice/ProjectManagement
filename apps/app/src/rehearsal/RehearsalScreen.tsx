/**
 * Plan → Rehearsal room «غرفة التمرين» (docs/foresight.md section 7), for the project's managers: the
 * answer first ("4 ways this project could fail, the closest first."), then each way Deputy drafted, in
 * code's order, with the signs it rests on and what could be changed, then code's signs. With Deputy
 * off the signs stand alone, each with code's own words and its fixed things to change. Every way and
 * every sign is answered "Make it a risk", "Try it in the time machine", "We have this covered" or "Not
 * likely here"; "Rehearse again" keeps this rehearsal, read-only, with its answers. No way carries a
 * chance: the order is code's (E98).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { tryHref, type TryChange } from '@almodeer/domain';
import { formatDate, interpolate, isolate, optionWords, pluralise, rehearsalKeptDropped, rehearsalSentence, signSentence } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Group, GroupRow, Icon, PageHeader, PageSkeleton, Sheet, Spinner, Tag, Text, TextField, useToast } from '../ui';
import { WarningIcon } from '../ui/icons';
import { useManages, useRefreshRoom, useRoom, type Answer, type Rehearsal, type Sign, type Way } from './data';

const strip = (text: string) => text.replace(/[\u2066-\u2069]/g, '');

/** A sign in code's words, as the reader reads it. */
function useSignWords() {
  const t = useTheme();
  return (sign: Pick<Sign, 'key' | 'facts'>) => signSentence(t.locale, sign);
}

type Item = { id: string; title: string; tryChange: TryChange | null; answer: Answer | null };

/** The reason sheet for "We have this covered" and "Not likely here". */
function ReasonSheet({ open, kind, onClose, onSave, busy }: { open: boolean; kind: 'covered' | 'not_likely'; onClose: () => void; onSave: (reason: string) => void; busy: boolean }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const [reason, setReason] = useState('');
  const ok = reason.trim().length > 0;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={r.answers[kind]}
      footer={
        <View style={{ flexDirection: 'row', gap: space[2], justifyContent: 'flex-end' }}>
          <Button label={r.cancel} variant="quiet" onPress={onClose} />
          <Button label={r.save} variant="primary" disabled={!ok || busy} loading={busy} onPress={() => onSave(reason.trim())} />
        </View>
      }
    >
      <TextField label={kind === 'covered' ? r.reasonCovered : r.reasonLabel} help={r.reasonHint} value={reason} onChangeText={setReason} multiline maxLength={500} />
    </Sheet>
  );
}

/** An answer kept, or the four answers to choose from. */
function Answers({ item, readOnly }: { item: Item; readOnly: boolean }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const trpc = useTRPC();
  const toast = useToast();
  const router = useRouter();
  const refresh = useRefreshRoom();
  const phone = t.layout === 'phone';
  const [reason, setReason] = useState<'covered' | 'not_likely' | null>(null);
  const [changing, setChanging] = useState(false);
  const answer = useMutation(
    trpc.rehearsal.answer.mutationOptions({
      onSuccess: async () => {
        await refresh();
        setReason(null);
        setChanging(false);
      },
      onError: () => toast.error(r.loadError),
    }),
  );
  const send = (kind: Answer['answer'], why: string | null = null) => answer.mutateAsync({ itemId: item.id, answer: kind, reason: why, language: t.locale });
  if (item.answer && !changing) {
    const a = item.answer;
    return (
      <View style={{ gap: space[2] }} testID="rehearsal-answer">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
          <Tag label={r.answered[a.answer]} />
          <Text variant="footnote" tone="muted">
            {interpolate(r.answeredBy, { name: isolate(a.by ?? ''), date: formatDate(t.locale, a.on, 'long') })}
          </Text>
        </View>
        {a.reason ? (
          <Text variant="body" autoDirection>
            {a.reason}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {a.riskId ? <Button label={r.openRisk} variant="quiet" size="small" onPress={() => router.push(`/plan/risks?entry=${a.riskId}` as Href)} /> : null}
          {a.scenarioId ? <Button label={r.openScenario} variant="quiet" size="small" onPress={() => router.push(`/plan/what-if/${a.scenarioId}` as Href)} /> : null}
          {readOnly ? null : <Button label={r.change} variant="quiet" size="small" onPress={() => setChanging(true)} />}
        </View>
      </View>
    );
  }
  if (readOnly) return null;
  return (
    <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', gap: space[2] }}>
      <Button label={r.answers.risk} variant="secondary" size="small" block={phone} disabled={answer.isPending} onPress={() => void send('risk')} />
      <Button
        label={r.answers.tried}
        variant="secondary"
        size="small"
        block={phone}
        disabled={answer.isPending}
        onPress={() => void send('tried').then(() => router.push(tryHref(strip(item.title), item.tryChange, item.id) as Href))}
      />
      <Button label={r.answers.covered} variant="quiet" size="small" block={phone} disabled={answer.isPending} onPress={() => setReason('covered')} />
      <Button label={r.answers.not_likely} variant="quiet" size="small" block={phone} disabled={answer.isPending} onPress={() => setReason('not_likely')} />
      {reason ? <ReasonSheet open kind={reason} busy={answer.isPending} onClose={() => setReason(null)} onSave={(why) => void send(reason, why)} /> : null}
    </View>
  );
}

function WayCard({ way, rehearsal }: { way: Way; rehearsal: Rehearsal }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const words = useSignWords();
  const phone = t.layout === 'phone';
  const signs = way.signs.map((ref) => rehearsal.signs.find((s) => s.ref === ref)).filter((s): s is Sign => Boolean(s));
  return (
    <Card padding={phone ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID="rehearsal-way">
        <Text variant="footnote" weight="600" tone="muted">
          {interpolate(r.wayLabel, { n: way.position })}
        </Text>
        <Text variant="headline" level={3} autoDirection>
          {way.title}
        </Text>
        <Text variant="body" autoDirection>
          {way.how}
        </Text>
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {r.restsOn}
          </Text>
          {signs.map((s) => (
            <Text key={s.id} variant="footnote" tone="muted">
              {words(s)}
            </Text>
          ))}
        </View>
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {r.toChange}
          </Text>
          <View role="list" style={{ gap: space[1] }}>
            {way.changes.map((c) => (
              <View key={c.text} role="listitem">
                <Text variant="body" autoDirection>
                  {c.text}
                </Text>
                <Text variant="footnote" tone="muted" autoDirection>
                  {interpolate(r.moves, { moves: c.moves })}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <Answers item={{ id: way.id, title: way.title, tryChange: way.tryChange, answer: way.answer }} readOnly={rehearsal.readOnly} />
      </View>
    </Card>
  );
}

function SignCard({ sign, rehearsal }: { sign: Sign; rehearsal: Rehearsal }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const words = useSignWords();
  const phone = t.layout === 'phone';
  const text = words(sign);
  return (
    <Card padding={phone ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID="rehearsal-sign">
        <Text variant="body" weight="600">
          {text}
        </Text>
        {sign.sources.some((x) => x.label) ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {sign.sources
              .map((x) => (x.kind === 'forecast' ? r.sources.forecast : x.kind === 'outside_view' ? r.sources.outside_view : x.label))
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {r.toChange}
          </Text>
          <View role="list">
            {sign.options.map((o) => (
              <Text key={o.key} role="listitem" variant="body">
                {optionWords(t.locale, o.key)}
              </Text>
            ))}
          </View>
        </View>
        <Answers item={{ id: sign.id, title: text, tryChange: sign.tryChange, answer: sign.answer }} readOnly={rehearsal.readOnly} />
      </View>
    </Card>
  );
}

/**
 * While Deputy joins the signs into ways, and when it could not: a card above the signs, which are
 * listed beneath it as code found them and can be answered meanwhile.
 */
function DeputyState({ failed }: { failed: boolean }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  return (
    <Card padding={space[4]}>
      <View role={failed ? 'alert' : 'status'} style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }} testID={failed ? 'rehearsal-deputy-failed' : 'rehearsal-deputy-working'}>
        {failed ? <Icon icon={WarningIcon} size={20} color={t.c.inkMuted} /> : <Spinner label={r.waiting} />}
        <View style={{ flex: 1, gap: space[1] }}>
          <Text variant="body" weight="600">
            {failed ? r.failed : r.waiting}
          </Text>
          <Text variant="footnote" tone="muted">
            {r.meanwhile}
          </Text>
        </View>
      </View>
    </Card>
  );
}

function Body({ rehearsal, underWay }: { rehearsal: Rehearsal; underWay: boolean }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const router = useRouter();
  const [showSigns, setShowSigns] = useState(false);
  const words = useSignWords();
  const ways = rehearsal.ways;
  const byWays = ways.length > 0;
  const items = byWays ? ways.map((w) => w.answer) : rehearsal.signs.map((s) => s.answer);
  const left = items.filter((a) => a === null).length;
  const keptDropped = rehearsal.waysState === 'done' ? rehearsalKeptDropped(t.locale, rehearsal.kept ?? 0, rehearsal.dropped ?? 0) : null;
  return (
    <View style={{ gap: space[4] }}>
      <Text variant={t.layout === 'phone' ? 'title2' : 'title1'} testID="rehearsal-sentence">
        {rehearsalSentence(t.locale, { ways: ways.length, signs: rehearsal.signs.length, rest: underWay })}
      </Text>
      <Text variant="footnote" tone="muted">
        {[interpolate(r.heldOn, { date: formatDate(t.locale, rehearsal.heldOn, 'long'), name: isolate(rehearsal.heldBy ?? '') }), items.length > 0 ? (left > 0 ? pluralise(t.locale, r.unanswered, left) : r.allAnswered) : null]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {rehearsal.readOnly ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
          <Tag label={r.readOnly} />
          <Button label={r.latest} variant="quiet" size="small" onPress={() => router.push('/plan/rehearsal' as Href)} />
        </View>
      ) : null}
      {rehearsal.waysState === 'waiting' || rehearsal.waysState === 'failed' ? <DeputyState failed={rehearsal.waysState === 'failed'} /> : null}
      {rehearsal.waysState === 'off' && !rehearsal.deputy && rehearsal.signs.length > 0 ? <Text variant="body">{r.deputyOff}</Text> : null}
      {byWays ? (
        <View style={{ gap: space[1] }}>
          {rehearsal.handWritten ? (
            <Text variant="footnote" tone="muted" testID="rehearsal-hand-written">
              {r.handWritten}
            </Text>
          ) : null}
          {keptDropped ? (
            <Text variant="footnote" tone="muted" testID="rehearsal-kept">
              {`${keptDropped}. ${r.droppedWhy}`}
            </Text>
          ) : null}
          <Text variant="footnote" tone="muted">
            {r.order}
          </Text>
        </View>
      ) : null}
      {byWays ? (
        <View role="list" style={{ gap: space[3] }}>
          {ways.map((w) => (
            <View key={w.id} role="listitem">
              <WayCard way={w} rehearsal={rehearsal} />
            </View>
          ))}
        </View>
      ) : null}
      {rehearsal.signs.length > 0 ? (
        <View style={{ gap: space[3] }}>
          {byWays ? (
            <Button
              label={`${showSigns ? r.hideSigns : r.showSigns} (${pluralise(t.locale, r.signsCount, rehearsal.signs.length)})`}
              variant="quiet"
              size="small"
              onPress={() => setShowSigns((x) => !x)}
            />
          ) : (
            <Text variant="headline" level={2}>
              {r.signsHeading}
            </Text>
          )}
          {!byWays || showSigns ? (
            <View role="list" style={{ gap: space[3] }}>
              {rehearsal.signs.map((s) => (
                <View key={s.id} role="listitem">
                  <SignCard sign={s} rehearsal={rehearsal} />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {rehearsal.noLonger.length > 0 ? (
        <View style={{ gap: space[2] }} testID="rehearsal-no-longer">
          <Text variant="headline" level={2}>
            {r.noLongerHeading}
          </Text>
          {rehearsal.noLonger.map((s) => (
            <View key={s.ref} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
              <Tag label={r.noLonger} outline />
              <Text variant="body" style={{ flexShrink: 1 }}>
                {words(s)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The room, at the latest rehearsal or an earlier one by id. */
export function RehearsalScreen({ rehearsalId }: { rehearsalId: string | null }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const trpc = useTRPC();
  const toast = useToast();
  const router = useRouter();
  const manages = useManages();
  const { project } = useSession();
  const room = useRoom(rehearsalId);
  const refresh = useRefreshRoom();
  const start = useMutation(
    trpc.rehearsal.start.mutationOptions({
      onSuccess: async () => {
        await refresh();
        if (rehearsalId) router.push('/plan/rehearsal' as Href);
      },
      onError: () => toast.error(r.loadError),
    }),
  );
  if (!manages) return <Redirect href={'/plan' as Href} />;
  if (room.isPending) return <PageSkeleton rows={3} />;
  if (!room.data) return <ErrorState message={r.loadError} onRetry={() => void room.refetch()} />;
  const data = room.data;
  const go = () => project && start.mutate({ projectId: project.id, language: t.locale });
  const latest = data.rehearsal && !data.rehearsal.readOnly;
  return (
    <View>
      <PageHeader
        title={r.title}
        subtitle={data.underWay ? r.questionRest : r.question}
        main={data.rehearsal === null || latest ? { label: data.rehearsal ? r.again : r.start, onPress: go } : undefined}
      />
      {start.isPending ? (
        <View role="status" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', marginBottom: space[4] }}>
          <Spinner />
        </View>
      ) : null}
      {data.rehearsal ? (
        <Body rehearsal={data.rehearsal} underWay={data.underWay} />
      ) : (
        // The header's "Rehearse the project" is the page's one main action, so the empty state carries none of its own.
        <EmptyState title={r.notYet} body={data.deputyOn ? r.never : r.neverOff} />
      )}
      {data.earlier.length > 0 ? (
        <View style={{ marginTop: space[6] }}>
          <Group title={r.earlier}>
            {data.earlier.map((e) => (
              <GroupRow
                key={e.id}
                title={formatDate(t.locale, e.heldOn, 'long')}
                subtitle={[e.heldBy, r.earlierNote].filter(Boolean).join(' · ')}
                href={`/plan/rehearsal/${e.id}`}
              />
            ))}
          </Group>
        </View>
      ) : null}
    </View>
  );
}
