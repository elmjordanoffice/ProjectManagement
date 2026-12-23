import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, interpolate } from '@almodeer/i18n';
import { LIMITS, type ClientEmail, type KickoffOutline, type KickoffSlide } from '@almodeer/domain';
import { errorCode, useTRPC } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  PageBack,
  PageHeader,
  PageSkeleton,
  Sheet,
  Spinner,
  Status,
  Text,
  TextField,
  useToast,
  type IconComponent,
} from '../ui';
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, EnvelopeSimpleIcon, LockSimpleIcon, PencilSimpleIcon, PlusIcon, PresentationIcon, TrashIcon } from '../ui/icons';
import { HandWrittenNote, Notice, RefChips } from './Bits';
import { isRunning, newId, planErrorText, runErrorText, useKickoff, type KickoffDrafts } from './data';
import { startedText } from './status';

type DraftState = KickoffDrafts[number];

const outlineText = (m: ReturnType<typeof useTheme>['m'], outline: KickoffOutline) =>
  outline.slides.map((s, i) => [`${interpolate(m.kickoff.slide, { number: i + 1 })}: ${s.title}`, ...s.points.map((p) => `- ${p}`)].join('\n')).join('\n\n');

function Slides({ outline }: { outline: KickoffOutline }) {
  const t = useTheme();
  return (
    <View role="list" style={{ gap: space[4] }}>
      {outline.slides.map((s, i) => (
        <View role="listitem" key={s.id} style={{ flexDirection: 'row', gap: space[3] }}>
          <View style={{ width: 28, height: 28, borderRadius: radius.pill, backgroundColor: t.c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="footnote" weight="600" tabular>
              {formatNumber(t.locale, i + 1)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: space[1] }}>
            <Text variant="body" weight="600" autoDirection>
              {s.title}
            </Text>
            {s.points.map((p, j) => (
              <View key={j} style={{ flexDirection: 'row', gap: space[2] }}>
                <Text variant="footnote" tone="muted" aria-hidden>
                  •
                </Text>
                <Text variant="footnote" autoDirection style={{ flex: 1 }}>
                  {p}
                </Text>
              </View>
            ))}
            <RefChips refs={s.refs} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Email({ email }: { email: ClientEmail }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ gap: 2 }}>
        <Text variant="caption" tone="muted" weight="600">
          {t.m.kickoff.subject}
        </Text>
        <Text variant="body" weight="600" autoDirection>
          {email.subject}
        </Text>
      </View>
      <View style={{ padding: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}>
        <Text variant="body" autoDirection selectable>
          {email.body}
        </Text>
      </View>
      <RefChips refs={email.refs} />
    </View>
  );
}

/** One of the two drafts: its state, its words, and what the manager can do with it. */
function DraftCard({
  state,
  icon,
  title,
  why,
  canDraft,
  canMarkSent,
  onDraft,
  drafting,
  onEdit,
  onCopy,
  onMarkSent,
}: {
  state: DraftState;
  icon: IconComponent;
  title: string;
  why: string;
  canDraft: boolean;
  canMarkSent: boolean;
  onDraft: () => void;
  drafting: boolean;
  onEdit: () => void;
  onCopy: () => void;
  onMarkSent: (() => void) | null;
}) {
  const t = useTheme();
  const k = t.m.kickoff;
  const phone = t.layout === 'phone';
  const running = isRunning(state.run?.status);
  const draft = state.draft;
  const sent = Boolean(draft?.sentOn);
  const unverified = draft?.outline?.unverified ?? draft?.email?.unverified ?? [];
  return (
    <Card padding={phone ? space[4] : space[5]} style={{ flex: 1 }}>
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: space[3] }}>
          <Icon icon={icon} size={22} color={t.c.ink} />
          <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
            <Text variant="title2" level={2}>
              {title}
            </Text>
            <Text variant="footnote" tone="muted">
              {why}
            </Text>
          </View>
          {draft ? <Status tone={sent ? 'green' : 'grey'} label={sent ? k.sent : k.draftOnly} /> : null}
        </View>
        {running ? (
          <Notice tone="deputy" busy>
            {k.drafting}
          </Notice>
        ) : null}
        {state.run?.status === 'failed' ? <Notice tone="warning">{`${k.failed} ${runErrorText(t.m, state.run.errorCode)}`}</Notice> : null}
        {draft?.handWritten ? <HandWrittenNote /> : null}
        {unverified.length > 0 && !sent ? <Notice tone="warning">{interpolate(k.unverified, { values: unverified.join(t.locale === 'ar' ? '، ' : ', ') })}</Notice> : null}
        {sent && draft?.sentOn ? (
          <Text variant="footnote" tone="success" weight="500">
            {interpolate(k.sentOn, { date: formatDate(t.locale, draft.sentOn), name: draft.sentBy ?? '' })}
          </Text>
        ) : null}
        {draft?.outline ? <Slides outline={draft.outline} /> : draft?.email ? <Email email={draft.email} /> : running ? null : (
          <Text variant="footnote" tone="muted">
            {k.notDrafted}
          </Text>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {draft ? <Button label={draft.outline ? k.copyOutline : k.copy} icon={CopyIcon} size="small" onPress={onCopy} /> : null}
          {onMarkSent && canMarkSent && draft && !sent && !running ? <Button label={k.markSent} size="small" variant="primary" onPress={onMarkSent} /> : null}
          {draft && !sent && !running ? <Button label={draft.outline ? k.editOutline : k.editEmail} icon={PencilSimpleIcon} size="small" onPress={onEdit} /> : null}
          {!sent ? (
            <Button label={draft ? k.redraft : k.draft} variant={draft ? 'quiet' : 'primary'} size="small" onPress={onDraft} loading={drafting} disabled={!canDraft || running} />
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function OutlineForm({ slides, onChange }: { slides: KickoffSlide[]; onChange: (slides: KickoffSlide[]) => void }) {
  const t = useTheme();
  const k = t.m.kickoff;
  const set = (id: string, patch: Partial<KickoffSlide>) => onChange(slides.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const move = (at: number, delta: number) => {
    const to = at + delta;
    if (to < 0 || to >= slides.length) return;
    const next = [...slides];
    [next[at], next[to]] = [next[to]!, next[at]!];
    onChange(next);
  };
  return (
    <View style={{ gap: space[4] }}>
      {slides.map((s, i) => {
        const name = interpolate(k.slide, { number: i + 1 });
        return (
          <View key={s.id} role="group" aria-label={name} style={{ gap: space[3], padding: space[4], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="footnote" weight="600" style={{ flex: 1 }}>
                {name}
              </Text>
              <IconButton icon={ArrowUpIcon} label={`${t.m.plans.moveUp}: ${name}`} onPress={() => move(i, -1)} disabled={i === 0} />
              <IconButton icon={ArrowDownIcon} label={`${t.m.plans.moveDown}: ${name}`} onPress={() => move(i, 1)} disabled={i === slides.length - 1} />
              <IconButton icon={TrashIcon} label={interpolate(k.removeSlide, { number: i + 1 })} onPress={() => onChange(slides.filter((x) => x.id !== s.id))} />
            </View>
            <TextField label={k.slideTitle} value={s.title} onChangeText={(title) => set(s.id, { title })} maxLength={LIMITS.cell} />
            <TextField
              label={k.points}
              help={k.pointsHelp}
              value={s.points.join('\n')}
              onChangeText={(v) => set(s.id, { points: v.split('\n').slice(0, 8) })}
              multiline
            />
          </View>
        );
      })}
      {slides.length < 16 ? (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button label={k.addSlide} icon={PlusIcon} onPress={() => onChange([...slides, { id: newId(), title: '', points: [], refs: [] }])} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Kickoff drafts: the deck outline and the first email to the client, drafted by Deputy from the
 * approved charter. Almodeer sends nothing; the project manager copies them and marks the email as
 * sent once it has gone from their own mail.
 */
export default function KickoffScreen() {
  const t = useTheme();
  const k = t.m.kickoff;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const { project } = useSession();
  const state = useKickoff();
  // The charter's approval and the other manager's edits show here without a reload.
  usePlanLive();
  const phone = t.layout === 'phone';
  const [editingOutline, setEditingOutline] = useState<KickoffSlide[] | null>(null);
  const [editingEmail, setEditingEmail] = useState<{ subject: string; body: string } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  // The draft's row version when the open sheet or dialog was opened. The page refreshes live, so a
  // co-manager's edit or Deputy's new draft can arrive meanwhile; saving or marking as sent then
  // fails as a conflict instead of replacing, or recording as sent, text the manager never saw.
  const [editingFrom, setEditingFrom] = useState<number | null>(null);
  const [confirmSent, setConfirmSent] = useState<number | null>(null);
  const [redrafting, setRedrafting] = useState<'kickoff_outline' | 'client_email' | null>(null);
  const refresh = () => void qc.invalidateQueries(trpc.kickoff.pathFilter());

  const draft = useMutation(
    trpc.kickoff.draft.mutationOptions({
      onSuccess: () => {
        setRedrafting(null);
        refresh();
      },
      onError: (e) => {
        setRedrafting(null);
        toast.error(planErrorText(t.m, e));
      },
    }),
  );
  const edit = useMutation(
    trpc.kickoff.edit.mutationOptions({
      onSuccess: () => {
        setEditingOutline(null);
        setEditingEmail(null);
        toast.success(t.m.plans.saved);
        refresh();
      },
      onError: (e) => {
        const code = errorCode(e);
        if (code === 'changedElsewhere' || code === 'emailSent') {
          setEditingOutline(null);
          setEditingEmail(null);
          toast.error(planErrorText(t.m, e));
          refresh();
        } else setEditError(planErrorText(t.m, e));
      },
    }),
  );
  const markSent = useMutation(
    trpc.kickoff.markSent.mutationOptions({
      onSuccess: () => {
        setConfirmSent(null);
        toast.success(k.markedSent);
        refresh();
        void qc.invalidateQueries(trpc.readiness.pathFilter());
      },
      onError: (e) => {
        setConfirmSent(null);
        toast.error(planErrorText(t.m, e));
        refresh();
      },
    }),
  );

  const back = <PageBack label={t.m.plans.title} onPress={() => router.navigate('/plan/plans')} style={{ marginBottom: space[2] }} />;
  const started = state.data?.visible ? state.data.started : null;
  const header = <PageHeader title={k.title} subtitle={started ? `${startedText(t.m, t.locale, started)} ${k.sendsNothing}` : k.intro} />;

  if (state.isPending) return <PageSkeleton rows={3} />;
  if (!state.data) return <ErrorState onRetry={() => void state.refetch()} detail={state.error?.message} />;
  if (!state.data.visible) {
    return (
      <>
        {back}
        {header}
        <EmptyState icon={LockSimpleIcon} title={t.m.plans.notSharedTitle} body={t.m.plans.notSharedBody} />
      </>
    );
  }
  const data = state.data;
  const outline = data.drafts.find((d) => d.kind === 'kickoff_outline')!;
  const email = data.drafts.find((d) => d.kind === 'client_email')!;
  const canDraft = data.charterApproved && data.ai.available;
  const copy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    toast.success(k.copied);
  };
  const startDraft = (kind: 'kickoff_outline' | 'client_email') => project && draft.mutate({ projectId: project.id, kind });
  // Deputy's new draft replaces the old one in place, edits included, and no earlier copy is kept,
  // so a draft that exists is replaced only once the manager says so.
  const askToDraft = (kind: 'kickoff_outline' | 'client_email') => {
    if ((kind === 'kickoff_outline' ? outline : email).draft) setRedrafting(kind);
    else startDraft(kind);
  };
  const saveOutline = () => {
    if (!editingOutline || !outline.draft?.outline || !project || editingFrom === null) return;
    const slides = editingOutline
      .map((s) => ({ ...s, title: s.title.trim(), points: s.points.map((p) => p.trim()).filter(Boolean) }))
      .filter((s) => s.title !== '' || s.points.length > 0);
    if (slides.some((s) => s.title === '')) {
      setEditError(t.m.plans.errors.invalid);
      return;
    }
    edit.mutate({ projectId: project.id, kind: 'kickoff_outline', rowVersion: editingFrom, content: { ...outline.draft.outline, slides } });
  };
  const saveEmail = () => {
    if (!editingEmail || !email.draft?.email || !project || editingFrom === null) return;
    if (editingEmail.subject.trim() === '' || editingEmail.body.trim() === '') {
      setEditError(t.m.plans.errors.invalid);
      return;
    }
    edit.mutate({ projectId: project.id, kind: 'client_email', rowVersion: editingFrom, content: { ...email.draft.email, ...editingEmail } });
  };

  const cards = [
    <DraftCard
      key="outline"
      state={outline}
      icon={PresentationIcon}
      title={k.outline}
      why={k.outlineWhy}
      canDraft={canDraft}
      canMarkSent={false}
      drafting={draft.isPending && draft.variables?.kind === 'kickoff_outline'}
      onDraft={() => askToDraft('kickoff_outline')}
      onEdit={() => {
        setEditError(null);
        setEditingFrom(outline.draft?.rowVersion ?? null);
        setEditingOutline(outline.draft?.outline?.slides ?? []);
      }}
      onCopy={() => outline.draft?.outline && void copy(outlineText(t.m, outline.draft.outline))}
      onMarkSent={null}
    />,
    <DraftCard
      key="email"
      state={email}
      icon={EnvelopeSimpleIcon}
      title={k.email}
      why={k.emailWhy}
      canDraft={canDraft}
      canMarkSent={data.canMarkSent}
      drafting={draft.isPending && draft.variables?.kind === 'client_email'}
      onDraft={() => askToDraft('client_email')}
      onEdit={() => {
        setEditError(null);
        setEditingFrom(email.draft?.rowVersion ?? null);
        setEditingEmail(email.draft?.email ? { subject: email.draft.email.subject, body: email.draft.email.body } : null);
      }}
      onCopy={() => email.draft?.email && void copy(`${email.draft.email.subject}\n\n${email.draft.email.body}`)}
      onMarkSent={() => email.draft && setConfirmSent(email.draft.rowVersion)}
    />,
  ];

  return (
    <View>
      {back}
      {header}
      <View style={{ gap: space[3], marginBottom: space[5] }}>
        {!data.charterApproved ? (
          <Notice tone="warning" action={<Button label={k.openCharter} size="small" onPress={() => router.push('/plan/plans/charter')} />}>
            {started ? k.needsCharterStarted : k.needsCharter}
          </Notice>
        ) : null}
        {!data.ai.available ? <Notice>{k.deputyOff}</Notice> : null}
        {data.drafts.some((d) => isRunning(d.run?.status)) ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }} aria-live="polite">
            <Spinner />
            <Text variant="footnote" tone="deputy" weight="500">
              {k.drafting}
            </Text>
          </View>
        ) : null}
      </View>
      {t.layout === 'desktop' ? <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[5] }}>{cards}</View> : <View style={{ gap: space[5] }}>{cards}</View>}
      <Sheet
        open={editingOutline !== null}
        onClose={() => setEditingOutline(null)}
        title={k.editOutline}
        width={680}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setEditingOutline(null)} block={phone} />
            <Button label={t.m.plans.save} variant="primary" onPress={saveOutline} loading={edit.isPending} block={phone} />
          </>
        }
      >
        {editError ? <Notice tone="warning">{editError}</Notice> : null}
        {editingOutline ? <OutlineForm slides={editingOutline} onChange={setEditingOutline} /> : null}
      </Sheet>
      <Sheet
        open={editingEmail !== null}
        onClose={() => setEditingEmail(null)}
        title={k.editEmail}
        width={680}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setEditingEmail(null)} block={phone} />
            <Button label={t.m.plans.save} variant="primary" onPress={saveEmail} loading={edit.isPending} block={phone} />
          </>
        }
      >
        {editError ? <Notice tone="warning">{editError}</Notice> : null}
        {editingEmail ? (
          <>
            <TextField label={k.subject} value={editingEmail.subject} onChangeText={(subject) => setEditingEmail({ ...editingEmail, subject })} maxLength={LIMITS.cell} />
            <TextField label={k.body} value={editingEmail.body} onChangeText={(body) => setEditingEmail({ ...editingEmail, body })} multiline maxLength={LIMITS.text} />
          </>
        ) : null}
      </Sheet>
      <ConfirmDialog
        open={confirmSent !== null}
        title={k.markSentTitle}
        body={k.markSentBody}
        confirmLabel={k.markSent}
        busy={markSent.isPending}
        onCancel={() => setConfirmSent(null)}
        onConfirm={() => confirmSent !== null && project && markSent.mutate({ projectId: project.id, rowVersion: confirmSent })}
      />
      <ConfirmDialog
        open={redrafting !== null}
        title={redrafting === 'client_email' ? k.redraftEmailTitle : k.redraftOutlineTitle}
        body={k.redraftBody}
        confirmLabel={k.redraft}
        destructive
        busy={draft.isPending}
        onCancel={() => setRedrafting(null)}
        onConfirm={() => redrafting && startDraft(redrafting)}
      />
    </View>
  );
}
