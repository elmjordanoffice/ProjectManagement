/**
 * A Library item (docs/knowledge-and-archive.md section 15): its answer first (a guide's first
 * paragraph, a term's meaning, what to ask a contact about, a client question's answer, a template
 * file's description and Download), then its words, tags, keeper and review date, and its links: each
 * opens its target for someone who reads it there, and reads "You are not on this project" for
 * everyone else. Its keeper and the organisation's owners and admins change it, hand it on, mark it
 * still right and retire it. Adding a new item is this page's form, `/knowledge/library/new?kind=`.
 */
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { KNOWLEDGE_KINDS, type KnowledgeKind } from '@almodeer/domain';
import { formatDate, interpolate, reviewLine, termName } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { API_URL } from '../lib/config';
import { asksForFile } from '../lib/query';
import { faultOf, saveErrorText } from '../lib/readErrorText';
import { httpStatus, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, RadioGroup, Sheet, Tag, Text, useToast } from '../ui';
import { BookOpenTextIcon, DownloadSimpleIcon } from '../ui/icons';
import { useLibraryItem, useReadsKnowledge, useRefreshKnowledge, type ItemDetail } from './data';
import { KNOWLEDGE_HOME } from './place';
import { LibraryForm } from './LibraryForm';

const LIBRARY = `${KNOWLEDGE_HOME}?view=library`;

function Line({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text variant="footnote" weight="600" tone="muted">
        {label}
      </Text>
      <Text variant="body" autoDirection align="own">
        {value}
      </Text>
    </View>
  );
}

/**
 * A guide's text as written, after its first paragraph, which the page answers with first: a line
 * starting with # is a heading, one with - a list item.
 */
function GuideText({ body }: { body: string }) {
  const rest = body.split(/\n\s*\n/).slice(1).join('\n\n');
  if (!rest.trim()) return null;
  return (
    <View style={{ gap: space[2] }}>
      {rest.split('\n').map((line, i) => {
        const text = line.trim();
        if (!text) return null;
        if (text.startsWith('#'))
          return (
            <Text key={i} variant="headline" level={3} autoDirection align="own">
              {text.replace(/^#+\s*/, '')}
            </Text>
          );
        if (text.startsWith('-'))
          return (
            <Text key={i} variant="body" autoDirection align="own">{`• ${text.replace(/^-\s*/, '')}`}</Text>
          );
        return (
          <Text key={i} variant="body" autoDirection align="own">
            {text}
          </Text>
        );
      })}
    </View>
  );
}

function Links({ detail }: { detail: ItemDetail }) {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  const k = t.m.knowledge;
  if (detail.links.length === 0) return null;
  const open = (l: ItemDetail['links'][number]) => {
    if (!l.projectId || !l.targetId) return;
    session.setProject(l.projectId);
    if (l.type === 'source_document') router.push(`/plan/documents/${l.targetId}` as Href);
    else if (l.type === 'register_entry') router.push(`/plan/risks?entry=${l.targetId}` as Href);
    else if (l.type === 'decision') router.push(`/plan/decisions/${l.targetId}` as Href);
    else router.push('/plan' as Href);
  };
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600" tone="muted">
        {k.library.links}
      </Text>
      {detail.links.map((l) =>
        l.reads ? (
          <Button key={l.id} label={l.project ? `${l.label} · ${l.project}` : (l.label ?? '')} variant="quiet" size="small" onPress={() => open(l)} />
        ) : (
          <View key={l.id} testID="link-closed" style={{ alignSelf: 'flex-start' }}>
            <Tag label={k.lessons.notOnProject} outline />
          </View>
        ),
      )}
    </View>
  );
}

export function LibraryItemPage() {
  const t = useTheme();
  const router = useRouter();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshKnowledge();
  const reads = useReadsKnowledge();
  const params = useLocalSearchParams<{ id: string }>();
  const k = t.m.knowledge;
  const l = k.library;
  const detail = useLibraryItem(params.id ?? null);
  const keepers = useQuery(trpc.knowledge.keepers.queryOptions(undefined, { enabled: reads }));
  const [editing, setEditing] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const [handing, setHanding] = useState(false);
  const [keeper, setKeeper] = useState<string | null>(null);
  /** Each step says itself what did not happen; a refusal and a lost connection have their own words. */
  const failed = (what: string) => (e: unknown) => toast.error(httpStatus(e) === 409 ? l.changed : faultOf(e) === 'ours' ? what : saveErrorText(t, e));
  const stillRight = useMutation(trpc.knowledge.stillRight.mutationOptions({ onSuccess: () => refresh(), onError: failed(l.failed.check) }));
  const retire = useMutation(
    trpc.knowledge.retire.mutationOptions({
      onSuccess: async () => {
        setRetiring(false);
        await refresh();
        router.replace(LIBRARY as Href);
      },
      onError: failed(l.failed.retire),
    }),
  );
  const handOn = useMutation(
    trpc.knowledge.handOn.mutationOptions({
      onSuccess: async () => {
        setHanding(false);
        await refresh();
      },
      onError: failed(l.failed.handOn),
    }),
  );
  const download = useMutation(
    trpc.knowledge.fileLink.mutationOptions({
      // Nothing is saved by a download, so it says only that it did not happen.
      meta: asksForFile,
      onSuccess: ({ url }) => void Linking.openURL(`${API_URL}${url}`),
      onError: () => toast.error(l.failed.download),
    }),
  );
  if (!reads) return <EmptyState icon={BookOpenTextIcon} title={k.title} body={k.guestsOnly} />;
  if (detail.isPending) return <PageSkeleton rows={4} />;
  if (!detail.data) return <ErrorState message={k.loadError} onRetry={() => void detail.refetch()} detail={detail.error?.message} />;
  const d = detail.data;
  const i = d.item;
  const f = i.fields as Record<string, unknown>;
  const s = (key: string) => (typeof f[key] === 'string' ? (f[key] as string) : null);
  const phone = t.layout === 'phone';
  const name = termName(t.locale, i);
  const reviewed = i.kind === 'guide' || i.kind === 'contact' || i.kind === 'client_question';
  return (
    <View style={{ width: '100%', gap: space[5] }}>
      <PageBack label={k.views.library} onPress={() => router.push(LIBRARY as Href)} />
      <PageHeader title={name} fact={l.kind[i.kind]} factUnder />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
        <Tag label={l.kind[i.kind]} />
        {i.due ? <Tag label={l.due} outline /> : null}
        {i.status === 'retired' ? <Tag label={l.retired} outline /> : null}
      </View>
      {/* The answer first, as each kind gives it. */}
      <Text variant={phone ? 'body' : 'headline'} weight="400" autoDirection align="own" testID="item-answer">
        {i.answer}
      </Text>
      {i.kind === 'template_file' ? (
        <Button label={l.download} icon={DownloadSimpleIcon} variant="secondary" loading={download.isPending} onPress={() => download.mutate({ id: i.id })} />
      ) : null}
      <Card padding={phone ? space[4] : space[5]}>
        <View style={{ gap: space[4] }}>
          {i.kind === 'guide' ? <GuideText body={i.body} /> : null}
          {i.kind === 'term' ? (
            <>
              <Line label={l.fields.english} value={s('english')} />
              <Line label={l.fields.arabic} value={s('arabic')} />
            </>
          ) : null}
          {i.kind === 'contact' ? (
            <>
              <Line label={l.fields.organisation} value={s('organisation')} />
              <Line label={l.fields.roleTitle} value={s('roleTitle')} />
              <Line label={l.fields.email} value={s('email')} />
              <Line label={l.fields.phone} value={s('phone')} />
            </>
          ) : null}
          {i.kind === 'client_question' ? <Line label={l.fields.client} value={s('client')} /> : null}
          {i.kind === 'template_file' ? <Line label={l.fields.file} value={s('fileName')} /> : null}
          {i.tags.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
              {i.tags.map((tag) => (
                <Tag key={tag} label={tag} />
              ))}
            </View>
          ) : null}
        </View>
      </Card>
      <Links detail={d} />
      <View style={{ gap: space[1] }}>
        <Text variant="footnote" tone="muted">
          {interpolate(l.keeper, { name: i.keeper.name })}
        </Text>
        {reviewed && i.reviewOn ? (
          <Text variant="footnote" tone="muted">
            {reviewLine(t.locale, { reviewOn: i.reviewOn, due: i.due })}
          </Text>
        ) : null}
        {i.lastCheckedOn ? (
          <Text variant="footnote" tone="muted">
            {interpolate(l.checkedLine, { date: formatDate(t.locale, i.lastCheckedOn, 'long') })}
          </Text>
        ) : null}
      </View>
      {i.canEdit && i.status === 'published' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {reviewed && i.due ? (
            <Button label={l.stillRight} variant="inverse" block={phone} loading={stillRight.isPending} onPress={() => stillRight.mutate({ id: i.id, version: i.version })} />
          ) : null}
          <Button label={l.edit} block={phone} onPress={() => setEditing(true)} />
          <Button label={l.handOn} block={phone} onPress={() => (setKeeper(i.keeper.id), setHanding(true))} />
          <Button label={l.retire} variant="quiet" block={phone} onPress={() => setRetiring(true)} />
        </View>
      ) : null}
      <Sheet open={editing} onClose={() => setEditing(false)} title={l.edit} width={560} placement="end" detent="full">
        {editing ? <LibraryForm kind={i.kind} item={d} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} /> : null}
      </Sheet>
      <Sheet
        open={handing}
        onClose={() => setHanding(false)}
        title={l.handOn}
        width={480}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setHanding(false)} block={phone} />
            <Button
              label={l.save}
              variant="primary"
              block={phone}
              disabled={!keeper || keeper === i.keeper.id}
              loading={handOn.isPending}
              onPress={() => keeper && handOn.mutate({ id: i.id, version: i.version, keeperId: keeper })}
            />
          </>
        }
      >
        <RadioGroup label={l.keeperLabel} value={keeper ?? i.keeper.id} options={(keepers.data ?? []).map((m) => ({ value: m.id, label: m.name }))} onChange={setKeeper} />
      </Sheet>
      <ConfirmDialog
        open={retiring}
        title={l.retire}
        body={interpolate(l.retireConfirm, { title: name })}
        confirmLabel={l.retire}
        busy={retire.isPending}
        onConfirm={() => retire.mutate({ id: i.id, version: i.version })}
        onCancel={() => setRetiring(false)}
      />
    </View>
  );
}

/** `/knowledge/library/new?kind=`: the form for a new item, the kind chosen first when none was. */
export function NewLibraryItemPage() {
  const t = useTheme();
  const router = useRouter();
  const reads = useReadsKnowledge();
  const params = useLocalSearchParams<{ kind?: string }>();
  const k = t.m.knowledge;
  const asked = (KNOWLEDGE_KINDS as readonly string[]).includes(params.kind ?? '') ? (params.kind as KnowledgeKind) : null;
  const [kind, setKind] = useState<KnowledgeKind>(asked ?? 'guide');
  if (!reads) return <EmptyState icon={BookOpenTextIcon} title={k.title} body={k.guestsOnly} />;
  return (
    <View style={{ width: '100%', gap: space[5], maxWidth: 640 }}>
      <PageBack label={k.views.library} onPress={() => router.push(LIBRARY as Href)} />
      <PageHeader title={k.library.addKind[kind]} compact />
      {asked ? null : <RadioGroup label={k.library.add} value={kind} options={KNOWLEDGE_KINDS.map((x) => ({ value: x, label: k.library.kind[x] }))} onChange={setKind} />}
      <LibraryForm key={kind} kind={kind} onDone={(id) => router.replace(`${KNOWLEDGE_HOME}/library/${id}` as Href)} onCancel={() => router.push(LIBRARY as Href)} />
    </View>
  );
}
