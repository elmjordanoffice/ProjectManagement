/**
 * A file in the archive (docs/knowledge-and-archive.md sections 3.2, 6 and 7): "Is this the right
 * file, and the latest?" Its sentence first ("Approved on 10 March 2027; version 2 of 2."), a scan or a
 * picture saying it is stored and shown, never read; then the preview itself: a PDF page by page, a
 * picture whole, a Word file's text labelled as text only, and for Excel and PowerPoint a plain reason to
 * download. Its versions as a short track beneath; its details beside it on a tablet and a computer. On a
 * phone Download, Details and the managers' "⋯" sit in a bar at the foot, within thumb reach. The managers set
 * its lifecycle, tags, sharing and details, and add a version, while the project is not archived.
 */
import { useRef, useState, type ComponentRef } from 'react';
import { Image, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { ARCHIVE_FILE_KINDS, FILE_LIFECYCLES_SET, MAX_DESCRIPTION, STAGES, type ArchiveFileKind, type SettableLifecycle, type Stage } from '@almodeer/domain';
import { fileSentence, fileSize, formatDate, interpolate, isolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { errorCode, useTRPC } from '../lib/trpc';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DateField, EmptyState, ErrorState, MoreActions, PageBack, PageHeader, PageSkeleton, Press, RadioGroup, Sheet, Switch, Text, TextField, useToast, web, type MoreAction } from '../ui';
import { TAB_BAR_HEIGHT } from '../shell/TabBar';
import { DownloadSimpleIcon, LockSimpleIcon } from '../ui/icons';
import { AddFileSheet } from './AddFileSheet';
import { useArchiveFile, useArchiveItems, useArchiveRefresh, fileUrl, type ArchiveFile } from './data';
import { LifecycleChip } from './LifecycleChip';
import { TagsField } from './TagsField';

type Editing = 'lifecycle' | 'tags' | 'sharing' | 'details' | 'version' | null;

function Preview({ f }: { f: ArchiveFile }) {
  const t = useTheme();
  const w = t.m.archive.file;
  const links = f.links;
  if (!links) return null;
  if (f.contentType === 'image/png' || f.contentType === 'image/jpeg') {
    return links.view ? (
      <View style={{ borderRadius: radius.m, overflow: 'hidden', backgroundColor: t.c.fill, aspectRatio: 3 / 2 }}>
        <Image source={{ uri: fileUrl(links.view) }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel={f.description ?? f.title} />
      </View>
    ) : null;
  }
  if (f.contentType === 'application/pdf') {
    if (links.pages.length === 0) return <Text variant="body" tone="muted" role="status">{w.previewLater}</Text>;
    return (
      <View style={{ gap: space[4] }}>
        {f.pageCount && f.pageCount > links.pages.length ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.pagesShown, { shown: links.pages.length, count: f.pageCount })}
          </Text>
        ) : null}
        {links.pages.map((p, i) => (
          <View key={p} style={{ gap: space[1] }}>
            <View style={{ borderRadius: radius.s, overflow: 'hidden', borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: '#ffffff', aspectRatio: 210 / 297 }}>
              <Image source={{ uri: fileUrl(p) }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel={interpolate(w.page, { n: i + 1 })} />
            </View>
            <Text variant="caption" tone="muted" tabular style={{ textAlign: 'center' }}>
              {interpolate(w.page, { n: i + 1 })}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  if (f.contentType?.includes('wordprocessingml') && f.passages.length > 0) {
    return (
      <View style={{ gap: space[3] }}>
        <Text variant="footnote" weight="600">
          {w.textOnly}
        </Text>
        {f.passages.map((p) => (
          <View key={p.id} style={{ gap: 4 }}>
            {p.heading ? (
              <Text variant="headline" lang={f.language}>
                {p.heading}
              </Text>
            ) : null}
            <Text variant="body" lang={f.language} selectable>
              {p.clauseRef ? `${p.clauseRef}  ${p.text}` : p.text}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <Text variant="body" tone="muted">
      {w.noPreview}
    </Text>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      {typeof children === 'string' ? (
        <Text variant="body" autoDirection>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

/** A link in the details panel, its words wrapping within the panel however long the task's or document's name. */
function DetailLink({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press role="link" onPress={onPress} style={({ hovered }) => ({ alignSelf: 'flex-start', minHeight: t.touch ? 44 : 32, justifyContent: 'center', borderRadius: radius.s, opacity: hovered ? 0.8 : 1 })}>
      <Text variant="body" weight="600" tone="link" autoDirection>
        {label}
      </Text>
    </Press>
  );
}

export function FilePage({ id }: { id: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const toast = useToast();
  const tasks = useTaskSheet();
  const { project } = useSession();
  const file = useArchiveFile(id);
  const index = useArchiveItems();
  const refresh = useArchiveRefresh();
  const [editing, setEditing] = useState<Editing>(null);
  const detailsRef = useRef<ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  const a = t.m.archive;
  const w = a.file;
  const done = (message: string) => async () => {
    await refresh();
    toast.success(message);
    setEditing(null);
  };
  const failed = () => toast.error(a.add.errors.failed);
  const setLifecycle = useMutation(trpc.archive.setLifecycle.mutationOptions({ onSuccess: done(a.lifecycleSheet.saved), onError: failed }));
  const setTags = useMutation(trpc.archive.setTags.mutationOptions({ onSuccess: done(a.tagsSheet.saved), onError: failed }));
  const setSharing = useMutation(trpc.archive.setSharing.mutationOptions({ onSuccess: done(a.sharingSheet.saved), onError: failed }));
  const setDetails = useMutation(trpc.archive.setDetails.mutationOptions({ onSuccess: done(a.detailsSheet.saved), onError: failed }));
  const back = <PageBack label={t.m.nav.documents} onPress={() => router.navigate('/plan/documents')} />;

  if (file.isPending) return <PageSkeleton rows={6} />;
  if (!file.data) {
    return (
      <View style={{ gap: space[4] }}>
        {back}
        {errorCode(file.error) === 'notFound' ? <EmptyState title={t.m.common.notFound} body={w.notFound} /> : <ErrorState onRetry={() => void file.refetch()} detail={file.error?.message} />}
      </View>
    );
  }
  const f = file.data;
  const current = f.versions.findIndex((v) => v.id === f.id) + 1 || 1;
  const latest = f.versions.at(-1);
  const kindWord = f.purpose === 'archive' ? a.fileKinds[f.kind as ArchiveFileKind] : t.m.documentKinds[f.kind as keyof typeof t.m.documentKinds];
  const canEdit = f.manages && !f.archived && f.purpose === 'archive';
  // Its details sit beside the pages on a tablet and a computer, and under them on a phone (section 3.4).
  const wide = t.layout !== 'phone';
  const parties = index.data?.parties ?? [];
  const sharedWith = f.sharing
    ? [...f.sharing.roles.map((r) => a.add.roles[r as keyof typeof a.add.roles] ?? r), ...f.sharing.parties.map((p) => parties.find((x) => x.id === p)?.name ?? '')].filter(Boolean)
    : [];

  const phone = t.layout === 'phone';
  const download = f.links?.download
    ? () => void openFileLink(f.links!.download!).catch(() => toast.error(t.m.documents.downloadFailed))
    : null;
  const more: MoreAction[] = canEdit
    ? [
        { key: 'lifecycle', label: w.setLifecycle, onPress: () => setEditing('lifecycle') },
        { key: 'tags', label: w.editTags, onPress: () => setEditing('tags') },
        { key: 'sharing', label: w.editSharing, onPress: () => setEditing('sharing') },
        { key: 'details', label: w.editDetails, onPress: () => setEditing('details') },
        ...(latest?.id === f.id ? [{ key: 'version', label: w.addVersion, onPress: () => setEditing('version') }] : []),
      ]
    : [];
  const showDetails = () => (detailsRef.current as unknown as HTMLElement | null)?.scrollIntoView?.({ behavior: t.prefs.reduceMotion ? 'auto' : 'smooth', block: 'start' });

  const details = (
    <Card padding={space[5]}>
      <View style={{ gap: space[4] }}>
        <Text variant="headline" level={2}>
          {w.details}
        </Text>
        <Detail label={w.kind}>{kindWord}</Detail>
        {f.stage ? <Detail label={w.stage}>{a.stages[f.stage]}</Detail> : null}
        {f.datedOn ? <Detail label={w.date}>{formatDate(t.locale, f.datedOn, 'long')}</Detail> : null}
        {f.description ? <Detail label={w.description}>{f.description}</Detail> : null}
        <Detail label={w.tags}>{f.tags.length > 0 ? f.tags.join(' · ') : w.noTags}</Detail>
        {f.sharing ? <Detail label={w.sharing}>{sharedWith.length > 0 ? sharedWith.join(' · ') : w.sharedWithNone}</Detail> : null}
        {f.size ? <Detail label={a.columns.size}>{fileSize(t.locale, f.size)}</Detail> : null}
        {f.signedCopyOf ? <DetailLink label={interpolate(w.signedCopyOf, { document: f.signedCopyOf.label })} onPress={() => router.push(`/plan/documents/outgoing/${f.signedCopyOf!.id}`)} /> : null}
        {f.fromTask ? <DetailLink label={interpolate(w.fromTask, { task: f.fromTask.name })} onPress={() => tasks.open(f.fromTask!.id)} /> : null}
        <View style={{ gap: space[1] }}>
          <Text variant="caption" tone="muted">
            {w.history}
          </Text>
          {f.addedOn && f.addedBy ? (
            <Text variant="footnote">{interpolate(w.added, { date: formatDate(t.locale, f.addedOn, 'long'), name: f.addedBy })}</Text>
          ) : null}
          {f.lifecycleBy && f.lifecycleOn ? (
            <Text variant="footnote">{interpolate(w.lifecycleSet, { lifecycle: w.lifecycleAs[f.lifecycle], date: formatDate(t.locale, f.lifecycleOn, 'long'), name: t.locale === 'ar' ? isolate(f.lifecycleBy) : f.lifecycleBy })}</Text>
          ) : null}
        </View>
      </View>
    </Card>
  );

  return (
    <View style={{ gap: space[2] }}>
      {back}
      <PageHeader
        fact={[kindWord, f.stage ? a.stages[f.stage] : null].filter(Boolean).join(' · ')}
        title={f.title}
        action={
          // On a phone these sit in the bar at the foot instead, within thumb reach (section 3.4).
          phone ? undefined : (
            <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
              {download ? <Button label={w.download} icon={DownloadSimpleIcon} onPress={download} /> : null}
              {more.length > 0 ? <MoreActions label={w.more} actions={more} /> : null}
            </View>
          )
        }
      />
      <View style={{ gap: space[2], marginBottom: space[4] }}>
        <Text variant="headline" weight="400" role="status">
          {fileSentence(t.locale, { lifecycle: f.lifecycle, on: f.lifecycleOn ?? f.addedOn ?? '', version: current, versions: Math.max(1, f.versions.length) })}
        </Text>
        {f.textState === 'scan' ? <Text variant="body">{w.scan}</Text> : f.textState === 'image' ? <Text variant="body">{w.image}</Text> : null}
        {latest && latest.id !== f.id ? <Text variant="body">{interpolate(w.replacedBy, { k: f.versions.length })}</Text> : null}
      </View>
      {f.access !== 'content' ? (
        <EmptyState icon={LockSimpleIcon} title={t.m.documents.notShared} body={w.metadataOnly} />
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[5], alignItems: 'flex-start' }}>
          <View style={{ flex: wide ? 3 : undefined, width: wide ? undefined : '100%', gap: space[4] }}>
            <Card padding={t.layout === 'phone' ? space[3] : space[5]}>
              <Preview f={f} />
            </Card>
            {f.versions.length > 1 ? (
              <Card padding={space[4]}>
                <Text variant="headline" level={2} style={{ marginBottom: space[3] }}>
                  {w.versions}
                </Text>
                <View role="list" style={{ flexDirection: 'row', gap: space[3], flexWrap: 'wrap' }}>
                  {f.versions.map((v) => (
                    <View key={v.id} role="listitem" style={{ gap: 4, padding: space[2], borderRadius: radius.s, borderWidth: v.id === f.id ? 2 : 1, borderColor: v.id === f.id ? t.c.ink : t.c.cardEdge }}>
                      <Button label={interpolate(w.versionRow, { k: v.number })} variant="quiet" size="small" onPress={() => router.push(`/plan/documents/${v.id}`)} />
                      <LifecycleChip lifecycle={v.lifecycle} />
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}
          </View>
          <View ref={detailsRef} style={{ flex: wide ? 2 : undefined, width: wide ? undefined : '100%' }}>
            {details}
          </View>
        </View>
      )}
      {phone && (download || more.length > 0 || f.access === 'content') ? (
        <View
          style={[
            { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[2], padding: space[3], borderRadius: radius.l, backgroundColor: t.c.card, borderWidth: 1, borderColor: t.c.cardEdge, zIndex: 2 },
            // It stays above the floating tab bar while the pages scroll under it.
            web({ position: 'sticky', bottom: insets.bottom + TAB_BAR_HEIGHT + space[4] }),
          ]}
        >
          <View style={{ flex: 1 }}>{download ? <Button label={w.download} icon={DownloadSimpleIcon} block onPress={download} /> : null}</View>
          {f.access === 'content' ? <Button label={w.details} variant="quiet" onPress={showDetails} /> : null}
          {more.length > 0 ? <MoreActions label={w.more} actions={more} /> : null}
        </View>
      ) : null}
      {canEdit ? (
        <>
          <LifecycleSheet open={editing === 'lifecycle'} onClose={() => setEditing(null)} value={f.lifecycle} busy={setLifecycle.isPending} onSave={(l) => setLifecycle.mutate({ id: f.id, version: f.version, lifecycle: l })} />
          <TagsSheet open={editing === 'tags'} onClose={() => setEditing(null)} value={f.tags} orgTags={index.data?.orgTags ?? []} projectTags={[...new Set((index.data?.items ?? []).flatMap((i) => i.tags))]} busy={setTags.isPending} onSave={(tags) => setTags.mutate({ id: f.id, version: f.version, tags })} />
          <SharingSheet
            open={editing === 'sharing'}
            onClose={() => setEditing(null)}
            roles={f.sharing?.roles ?? []}
            parties={f.sharing?.parties ?? []}
            options={parties}
            busy={setSharing.isPending}
            onSave={(roles, chosen) => setSharing.mutate({ id: f.id, version: f.version, roles: roles as ('team' | 'sponsor' | 'observer')[], parties: chosen })}
          />
          <DetailsSheet open={editing === 'details'} onClose={() => setEditing(null)} f={f} busy={setDetails.isPending} onSave={(d) => setDetails.mutate({ id: f.id, version: f.version, ...d })} />
          {project ? (
            <AddFileSheet
              open={editing === 'version'}
              onClose={() => setEditing(null)}
              projectId={project.id}
              mode={{ kind: 'version', of: { id: f.id, title: f.title } }}
              parties={parties}
              projectTags={[]}
              orgTags={[]}
              onAdded={(newId) => router.replace(`/plan/documents/${newId}`)}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function Footer({ onClose, onSave, label, busy }: { onClose: () => void; onSave: () => void; label: string; busy: boolean }) {
  const t = useTheme();
  return (
    <>
      <Button label={t.m.common.cancel} onPress={onClose} />
      <Button label={label} variant="primary" onPress={onSave} loading={busy} />
    </>
  );
}

function LifecycleSheet({ open, onClose, value, busy, onSave }: { open: boolean; onClose: () => void; value: string; busy: boolean; onSave: (l: SettableLifecycle) => void }) {
  const t = useTheme();
  const w = t.m.archive.lifecycleSheet;
  const [chosen, setChosen] = useState<SettableLifecycle>((FILE_LIFECYCLES_SET as readonly string[]).includes(value) ? (value as SettableLifecycle) : 'received');
  return (
    <Sheet open={open} onClose={onClose} title={w.title} footer={<Footer onClose={onClose} onSave={() => onSave(chosen)} label={w.save} busy={busy} />}>
      <RadioGroup label={t.m.archive.lifecycleLabel} value={chosen} options={FILE_LIFECYCLES_SET.map((l) => ({ value: l, label: t.m.archive.lifecycle[l] }))} onChange={setChosen} />
    </Sheet>
  );
}

function TagsSheet({
  open,
  onClose,
  value,
  projectTags,
  orgTags,
  busy,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  value: string[];
  projectTags: string[];
  orgTags: string[];
  busy: boolean;
  onSave: (tags: string[]) => void;
}) {
  const t = useTheme();
  const w = t.m.archive.tagsSheet;
  const [tags, setTags] = useState(value);
  return (
    <Sheet open={open} onClose={onClose} title={w.title} footer={<Footer onClose={onClose} onSave={() => onSave(tags)} label={w.save} busy={busy} />}>
      <TagsField value={tags} onChange={setTags} project={projectTags} organisation={orgTags} />
    </Sheet>
  );
}

function SharingSheet({
  open,
  onClose,
  roles,
  parties,
  options,
  busy,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  roles: string[];
  parties: string[];
  options: { id: string; name: string }[];
  busy: boolean;
  onSave: (roles: string[], parties: string[]) => void;
}) {
  const t = useTheme();
  const w = t.m.archive.sharingSheet;
  const [r, setR] = useState(roles);
  const [p, setP] = useState(parties);
  const flip = (list: string[], set: (v: string[]) => void, id: string, on: boolean) => set(on ? [...list, id] : list.filter((x) => x !== id));
  return (
    <Sheet open={open} onClose={onClose} title={w.title} description={t.m.archive.add.sharingHint} footer={<Footer onClose={onClose} onSave={() => onSave(r, p)} label={w.save} busy={busy} />}>
      {(['team', 'sponsor', 'observer'] as const).map((role) => (
        <Switch key={role} row label={t.m.archive.add.roles[role]} value={r.includes(role)} onChange={(on) => flip(r, setR, role, on)} />
      ))}
      {options.length > 0 ? (
        <Text variant="footnote" weight="600">
          {w.parties}
        </Text>
      ) : null}
      {options.map((o) => (
        <Switch key={o.id} row label={o.name} value={p.includes(o.id)} onChange={(on) => flip(p, setP, o.id, on)} />
      ))}
    </Sheet>
  );
}

function DetailsSheet({
  open,
  onClose,
  f,
  busy,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  f: ArchiveFile;
  busy: boolean;
  onSave: (d: { title: string; kind: ArchiveFileKind; datedOn: string | null; description: string | null; stage: Stage }) => void;
}) {
  const t = useTheme();
  const a = t.m.archive;
  const [title, setTitle] = useState(f.title);
  const [kind, setKind] = useState<ArchiveFileKind>((f.kind as ArchiveFileKind) ?? 'other');
  const [datedOn, setDatedOn] = useState(f.datedOn ?? '');
  const [description, setDescription] = useState(f.description ?? '');
  const [stage, setStage] = useState<Stage>(f.stage ?? 'initiating');
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={a.detailsSheet.title}
      detent="full"
      footer={<Footer onClose={onClose} onSave={() => onSave({ title: title.trim(), kind, datedOn: datedOn || null, description: description.trim() || null, stage })} label={a.detailsSheet.save} busy={busy} />}
    >
      <TextField label={a.add.titleField} value={title} onChangeText={setTitle} maxLength={200} />
      <RadioGroup
        label={a.add.kind}
        value={kind}
        options={ARCHIVE_FILE_KINDS.filter((k) => k !== 'signed_copy' || f.signedCopyOf).map((k) => ({ value: k, label: a.fileKinds[k] }))}
        onChange={setKind}
      />
      <DateField label={a.add.date} value={datedOn} onChangeText={setDatedOn} />
      <TextField label={a.add.description} help={a.add.descriptionHint} value={description} onChangeText={setDescription} maxLength={MAX_DESCRIPTION} multiline />
      <RadioGroup label={a.file.stage} value={stage} options={STAGES.map((s) => ({ value: s, label: a.stages[s] }))} onChange={setStage} />
    </Sheet>
  );
}
