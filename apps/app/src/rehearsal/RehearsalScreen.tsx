/**
 * Plan → Rehearsal room «غرفة التمرين» (docs/foresight.md section 7), for the project's managers: the
 * answer first ("4 ways this project could fail, the closest first."), then each way Deputy drafted, in
 * Almodeer's order, with the signs it rests on (one tap away on a phone) and what could be changed, then
 * the signs Almodeer found. With Deputy off the signs stand alone, each in Almodeer's own words with its
 * fixed things to change. Every way and every sign is answered "Make it a risk", "Try it in What
 * if…", "We have this covered" or "Not likely here", four peers in one style; "Rehearse again" keeps
 * this rehearsal, read-only, with its answers, and is the page's main action only once every way is
 * answered. No way carries a chance: Almodeer orders them by how close each is (E98).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { tryHref, type TryChange } from '@almodeer/domain';
import { clauseLabel, formatDate, formatNumber, interpolate, isolate, optionWords, pluralise, rehearsalSentence, signSentence } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Group, GroupRow, Icon, PageHeader, PageSkeleton, Sheet, Spinner, Tag, Text, TextField, useToast } from '../ui';
import { CaretDownIcon, CaretUpIcon, ShieldWarningIcon, WarningIcon } from '../ui/icons';
import { useManages, useRefreshRoom, useRoom, type Answer, type Rehearsal, type Sign, type Way } from './data';
import { shownWords } from './words';

const strip = (text: string) => text.replace(/[\u2066-\u2069]/g, '');

/** A sign in Almodeer's words, as the reader reads it. */
function useSignWords() {
  const t = useTheme();
  // People read labels in the glossary's form; Deputy is given the sentence as it always was (shownWords only changes what is shown).
  return (sign: Pick<Sign, 'key' | 'facts'>) => shownWords(t.locale, signSentence(t.locale, sign, { forReader: true }));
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
      onError: () => toast.error(r.saveFailed),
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
  // The four answers are peers, so they share one look; on a phone each is a full-width row.
  return (
    <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: phone ? 'nowrap' : 'wrap', gap: space[2] }}>
      <Button label={r.answers.risk} variant="secondary" size="small" block={phone} disabled={answer.isPending} onPress={() => void send('risk')} />
      <Button
        label={r.answers.tried}
        variant="secondary"
        size="small"
        block={phone}
        disabled={answer.isPending}
        onPress={() => void send('tried').then(() => router.push(tryHref(strip(item.title), item.tryChange, item.id) as Href))}
      />
      <Button label={r.answers.covered} variant="secondary" size="small" block={phone} disabled={answer.isPending} onPress={() => setReason('covered')} />
      <Button label={r.answers.not_likely} variant="secondary" size="small" block={phone} disabled={answer.isPending} onPress={() => setReason('not_likely')} />
      {reason ? <ReasonSheet open kind={reason} busy={answer.isPending} onClose={() => setReason(null)} onSave={(why) => void send(reason, why)} /> : null}
    </View>
  );
}

function WayCard({ way, rehearsal }: { way: Way; rehearsal: Rehearsal }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const words = useSignWords();
  const phone = t.layout === 'phone';
  // On a phone the signs a way rests on are one tap away, so one way fits a screen (docs/foresight.md section 3.4).
  const [signsOpen, setSignsOpen] = useState(false);
  const signs = way.signs.map((ref) => rehearsal.signs.find((s) => s.ref === ref)).filter((s): s is Sign => Boolean(s));
  const signList = signs.map((s) => (
    <Text key={s.id} variant="footnote" tone="muted">
      {words(s)}
    </Text>
  ));
  return (
    <Card padding={phone ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID="rehearsal-way">
        <Text variant="footnote" weight="600" tone="muted">
          {interpolate(r.wayLabel, { n: way.position })}
        </Text>
        <Text variant="headline" level={3} autoDirection>
          {shownWords(t.locale, way.title)}
        </Text>
        <Text variant="body" autoDirection>
          {shownWords(t.locale, way.how)}
        </Text>
        {phone ? (
          <View style={{ gap: space[1] }}>
            <View style={{ alignItems: 'flex-start', marginStart: -space[3] }}>
              <Button
                label={pluralise(t.locale, r.restsOnCount, signs.length)}
                variant="quiet"
                size="small"
                icon={signsOpen ? CaretUpIcon : CaretDownIcon}
                iconEnd
                aria-expanded={signsOpen}
                onPress={() => setSignsOpen(!signsOpen)}
              />
            </View>
            {signsOpen ? signList : null}
          </View>
        ) : (
          <View style={{ gap: space[1] }}>
            <Text variant="footnote" weight="600">
              {r.restsOn}
            </Text>
            {signList}
          </View>
        )}
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {r.toChange}
          </Text>
          <View role="list" style={{ gap: space[1] }}>
            {way.changes.map((c) => (
              <View key={c.text} role="listitem">
                <Text variant="body" autoDirection>
                  {shownWords(t.locale, c.text)}
                </Text>
                <Text variant="footnote" tone="muted" autoDirection>
                  {interpolate(r.moves, { moves: shownWords(t.locale, c.moves) })}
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
        <Text variant="body">{text}</Text>
        {sign.sources.some((x) => x.label) ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {sign.sources
              .map((x) => (x.kind === 'forecast' ? r.sources.forecast : x.kind === 'outside_view' ? r.sources.outside_view : x.kind === 'fact' || x.kind === 'passage' ? clauseLabel(t.locale, x.label) : x.label))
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
                {optionWords(t.locale, o.key, { forReader: true })}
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

/** How many of a rehearsal's ways or signs are still to answer. */
export function stillToAnswer(rehearsal: Rehearsal): number {
  const items = rehearsal.ways.length > 0 ? rehearsal.ways.map((w) => w.answer) : rehearsal.signs.map((s) => s.answer);
  return items.filter((a) => a === null).length;
}

function Body({ rehearsal, underWay }: { rehearsal: Rehearsal; underWay: boolean }) {
  const t = useTheme();
  const r = t.m.rehearsal;
  const router = useRouter();
  const [showSigns, setShowSigns] = useState(false);
  const [rules, setRules] = useState(false);
  const words = useSignWords();
  const ways = rehearsal.ways;
  const byWays = ways.length > 0;
  const items = byWays ? ways.map((w) => w.answer) : rehearsal.signs.map((s) => s.answer);
  const left = stillToAnswer(rehearsal);
  const dropped = rehearsal.waysState === 'done' && (rehearsal.dropped ?? 0) > 0;
  // One muted line under the answer: how many ways were kept, and that the demo's are written by hand; the rules one tap away.
  const kept = [
    dropped ? interpolate(r.keptOf, { kept: formatNumber(t.locale, rehearsal.kept ?? 0), total: formatNumber(t.locale, (rehearsal.kept ?? 0) + (rehearsal.dropped ?? 0)) }) : null,
    rehearsal.handWritten ? r.handWritten : null,
  ]
    .filter(Boolean)
    .join(' · ');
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
          {kept ? (
            <Text variant="footnote" tone="muted" testID="rehearsal-kept">
              {kept}
            </Text>
          ) : null}
          <View style={{ alignItems: 'flex-start', marginStart: -space[3] }}>
            <Button label={r.howWorked} variant="quiet" size="small" icon={rules ? CaretUpIcon : CaretDownIcon} iconEnd aria-expanded={rules} onPress={() => setRules(!rules)} />
          </View>
          {rules ? (
            <View style={{ gap: space[1] }} testID="rehearsal-rules">
              <Text variant="footnote" tone="muted">
                {r.order}
              </Text>
              <Text variant="footnote" tone="muted">
                {r.droppedWhy}
              </Text>
            </View>
          ) : null}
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
            <View style={{ alignItems: 'flex-start', marginStart: -space[3] }}>
              <Button
                label={pluralise(t.locale, showSigns ? r.hideSigns : r.showSigns, rehearsal.signs.length)}
                variant="quiet"
                size="small"
                icon={showSigns ? CaretUpIcon : CaretDownIcon}
                iconEnd
                aria-expanded={showSigns}
                onPress={() => setShowSigns((x) => !x)}
              />
            </View>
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
      onError: () => toast.error(r.saveFailed),
    }),
  );
  if (!manages) return <Redirect href={'/plan' as Href} />;
  if (room.isPending) return <PageSkeleton rows={3} />;
  if (!room.data) return <ErrorState message={r.loadError} onRetry={() => void room.refetch()} detail={room.error?.message} />;
  const data = room.data;
  const go = () => project && start.mutate({ projectId: project.id, language: t.locale });
  const latest = data.rehearsal && !data.rehearsal.readOnly ? data.rehearsal : null;
  // Answering is the next step while any way is still to answer, so "Rehearse again" waits beside it, not as the main action.
  const owed = latest ? stillToAnswer(latest) > 0 : false;
  const needs = !data.reads.contract && !data.reads.schedule ? r.needs.both : !data.reads.contract ? r.needs.contract : !data.reads.schedule ? r.needs.schedule : null;
  return (
    <View>
      <PageHeader
        title={r.title}
        subtitle={data.underWay ? r.questionRest : r.question}
        main={latest && !owed ? { label: r.again, onPress: go } : undefined}
        action={
          latest && owed ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={r.again} variant="secondary" size={t.layout === 'phone' ? 'small' : 'regular'} onPress={go} testID="rehearse-again" />
            </View>
          ) : undefined
        }
      />
      {start.isPending ? (
        <View role="status" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', marginBottom: space[4] }}>
          <Spinner />
        </View>
      ) : null}
      {data.rehearsal ? (
        <Body rehearsal={data.rehearsal} underWay={data.underWay} />
      ) : (
        // Never rehearsed: the empty state teaches what a rehearsal reads, says what this project lacks for it, and holds the one next step.
        <EmptyState icon={ShieldWarningIcon} title={r.notYet} body={[data.deputyOn ? r.never : r.neverOff, needs].filter(Boolean).join(' ')} action={{ label: r.start, onPress: go }} />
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
