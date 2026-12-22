/**
 * A task's activity (UX-55): one list, oldest first, of its comments, check-ins and changes, with
 * the comment box at its foot. A comment can name people on the project with "@" (the name is
 * shown, nothing is sent to them) and carry files, kept encrypted and opened through a short-lived
 * link. Everyone who sees the task sees its activity and files; nobody else does.
 */
import { useMemo, useRef, useState } from 'react';
import { View, type TextInputKeyPressEvent } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mentionMatches, mentionQuery, mentionRuns } from '@almodeer/domain';
import { formatDate, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { openFileLink, pickDocument } from '../lib/files';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, domProps, Icon, IconButton, Press, Segmented, Text, TextField, useToast } from '../ui';
import { FileIcon, PaperclipIcon, PencilSimpleIcon, TrashIcon, XIcon } from '../ui/icons';
import { fileSize, MAX_COMMENT_FILES, uploadAttachment } from './attachments';
import type { PlanSnapshot, PlanTask } from './data';
import { day, dayAndTime, joinList } from './format';
import { Fold } from './Fold';

type Item = AppRouterOutputs['tasks']['activity']['items'][number];
type Filter = 'all' | 'comments' | 'checkins' | 'changes';
type Pending = { id: string; fileName: string; fileSize: number };

/** Entries shown before "Show earlier": the newest, since the list reads down to the comment box. */
const SHOWN = 15;

const KINDS: Record<Exclude<Filter, 'all'>, Item['kind']> = { comments: 'comment', checkins: 'checkin', changes: 'change' };

export function ActivitySection({
  snapshot,
  task,
  composer = true,
  open,
  onToggle,
}: {
  snapshot: PlanSnapshot;
  task: PlanTask;
  /** False where the comment box is pinned to the foot of the panel instead (a phone, UX-19). */
  composer?: boolean;
  open?: boolean;
  onToggle?: (open: boolean) => void;
}) {
  const t = useTheme();
  const trpc = useTRPC();
  const activity = useQuery(trpc.tasks.activity.queryOptions({ taskId: task.id }));
  const [filter, setFilter] = useState<Filter>('all');
  const [all, setAll] = useState(false);
  const a = t.m.task.activity;

  const items = (activity.data?.items ?? []).filter((i) => filter === 'all' || i.kind === KINDS[filter]);
  const shown = all ? items : items.slice(-SHOWN);
  const earlier = items.length - shown.length;
  const files = activity.data?.files ?? [];
  // Check-ins are a commitment's; a task nobody has checked in on is not offered the filter.
  const hasCheckins = filter === 'checkins' || (activity.data?.items ?? []).some((i) => i.kind === 'checkin');

  const everything = activity.data?.items ?? [];
  const comments = everything.filter((i) => i.kind === 'comment').length;
  const latest = everything.at(-1);
  // Folded on a phone, the row says how much there is and when it last changed.
  const summary = latest
    ? [comments > 0 ? pluralise(t.locale, t.m.handheld.comments, comments) : null, interpolate(t.m.handheld.latest, { date: formatDate(t.locale, latest.on, 'medium') })].filter(Boolean).join(' · ')
    : a.empty;

  return (
    <Fold title={a.title} summary={summary} open={open} onToggle={onToggle}>
      <View style={{ gap: space[3] }}>
      <Segmented
        label={a.show}
        value={filter}
        segments={[
          { value: 'all', label: a.filters.all },
          { value: 'comments', label: a.filters.comments },
          ...(hasCheckins ? [{ value: 'checkins' as const, label: a.filters.checkins }] : []),
          { value: 'changes', label: a.filters.changes },
        ]}
        onChange={(f) => {
          setFilter(f);
          setAll(false);
        }}
      />
      {files.length > 0 ? (
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {a.files}
          </Text>
          <View role="list" aria-label={a.files} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {files.map((f) => (
              <View key={f.id} role="listitem">
                <FileChip file={f} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {earlier > 0 ? (
        <Button label={pluralise(t.locale, a.earlier, earlier)} variant="quiet" size="small" onPress={() => setAll(true)} />
      ) : null}
      {activity.data && items.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {filter === 'all' ? a.empty : a.emptyFiltered}
        </Text>
      ) : null}
      <View role="list" aria-label={a.title} style={{ gap: space[3] }}>
        {shown.map((item) => (
          <View key={item.id} role="listitem">
            {item.kind === 'comment' ? (
              <CommentEntry item={item} snapshot={snapshot} />
            ) : item.kind === 'checkin' ? (
              <CheckinEntry item={item} />
            ) : (
              <ChangeEntry item={item} />
            )}
          </View>
        ))}
      </View>
      {composer ? <Composer snapshot={snapshot} task={task} /> : null}
      </View>
    </Fold>
  );
}

function FileChip({ file, onRemove }: { file: { id: string; fileName: string; fileSize: number }; onRemove?: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const a = t.m.task.activity;
  const size = fileSize(t.locale, file.fileSize, a.size);
  const open = async () => {
    try {
      const { url } = await client.tasks.attachmentLink.mutate({ attachmentId: file.id });
      await openFileLink(url);
    } catch {
      toast.error(a.fileGone);
    }
  };
  const body = (
    <>
      <Icon icon={FileIcon} size={16} color={t.c.inkMuted} />
      <Text variant="footnote" weight="600" numberOfLines={1} autoDirection style={{ flexShrink: 1, color: onRemove ? t.c.ink : t.c.link }}>
        {file.fileName}
      </Text>
      <Text variant="caption" tone="muted" tabular>
        {size}
      </Text>
    </>
  );
  const frame = { flexDirection: 'row', alignItems: 'center', gap: space[1], maxWidth: 280, minHeight: t.touch ? 44 : 32, paddingHorizontal: space[2], borderRadius: radius.s, borderWidth: 1, borderColor: t.c.line } as const;
  if (onRemove)
    return (
      <View style={[frame, { paddingEnd: 0 }]}>
        {body}
        <IconButton icon={XIcon} label={interpolate(a.removeFile, { name: file.fileName })} onPress={onRemove} />
      </View>
    );
  return (
    <Press role="link" aria-label={interpolate(a.download, { name: file.fileName, size })} onPress={() => void open()} style={({ hovered }) => [frame, { backgroundColor: hovered ? t.c.glassHover : 'transparent' }]}>
      {body}
    </Press>
  );
}

/** The comment's text, with the people it names drawn as names. */
function CommentBody({ body, mentions }: { body: string; mentions: { personId: string; name: string }[] }) {
  const t = useTheme();
  const people = mentions.map((m) => ({ id: m.personId, name: m.name }));
  return (
    <Text variant="body" autoDirection selectable>
      {mentionRuns(body, people).map((run, i) =>
        run.personId ? (
          // A name keeps its own direction, so "@Yousef Karim" reads the right way round on an Arabic page, and an Arabic name on an English one.
          <Text key={i} variant="body" weight="600" autoDirection style={{ color: t.c.link }}>
            {run.text}
          </Text>
        ) : (
          run.text
        ),
      )}
    </Text>
  );
}

function CommentEntry({ item, snapshot }: { item: Extract<Item, { kind: 'comment' }>; snapshot: PlanSnapshot }) {
  const t = useTheme();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const a = t.m.task.activity;
  const who = item.authorName ?? t.m.task.someone;
  const refetch = () => void qc.invalidateQueries(trpc.tasks.activity.pathFilter());

  const save = async () => {
    if (editing === null || (!editing.trim() && item.files.length === 0)) return;
    try {
      await client.tasks.editComment.mutate({ commentId: item.id, body: editing });
      setEditing(null);
      refetch();
    } catch {
      toast.error(t.m.plan.errors.generic);
    }
  };

  return (
    <View style={{ flexDirection: 'row', gap: space[3] }}>
      <Avatar name={who} size={28} />
      <View style={{ flex: 1, gap: space[1] }}>
        {/* The name and time wrap on a narrow phone; the edit and delete buttons stay together at the end. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: 2 }}>
            <Text variant="footnote" weight="600" autoDirection>
              {who}
            </Text>
            <Text variant="caption" tone="muted" tabular>
              {dayAndTime(t.locale, item.on, item.at)}
              {item.editedAt ? ` · ${t.m.task.edited}` : ''}
            </Text>
          </View>
          {item.mine && editing === null ? (
            <>
              <IconButton icon={PencilSimpleIcon} label={t.m.task.editComment} onPress={() => setEditing(item.body)} />
              <IconButton
                icon={TrashIcon}
                label={t.m.task.deleteComment}
                onPress={async () => {
                  try {
                    await client.tasks.deleteComment.mutate({ commentId: item.id });
                    toast.success(t.m.task.commentDeleted);
                    refetch();
                  } catch {
                    toast.error(t.m.plan.errors.generic);
                  }
                }}
              />
            </>
          ) : null}
        </View>
        {editing !== null ? (
          <View style={{ gap: space[2] }}>
            <MentionField label={t.m.task.editComment} value={editing} onChange={setEditing} snapshot={snapshot} autoFocus />
            <View style={{ flexDirection: 'row', gap: space[2] }}>
              <Button label={t.m.task.save} size="small" onPress={() => void save()} />
              <Button label={t.m.common.cancel} size="small" variant="secondary" onPress={() => setEditing(null)} />
            </View>
          </View>
        ) : item.body ? (
          <CommentBody body={item.body} mentions={item.mentions} />
        ) : null}
        {item.files.length > 0 ? (
          <View role="list" aria-label={a.filesOn} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {item.files.map((f) => (
              <View key={f.id} role="listitem">
                <FileChip file={f} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function CheckinEntry({ item }: { item: Extract<Item, { kind: 'checkin' }> }) {
  const t = useTheme();
  const c = t.m.commitments;
  const by = [item.recordedBy ? interpolate(c.recordedBy, { name: item.recordedBy }) : null, item.noteSource === 'draft' ? c.fromDraft : null].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', gap: space[3] }}>
      <Avatar name={item.personName} size={28} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="footnote">
          <NameFirst template={t.m.task.activity.checkinLine} name={item.personName} params={{ confidence: t.m.confidence[item.confidence] }} />
          {item.percent !== null ? ` · ${interpolate(c.percentDone, { percent: formatPercent(t.locale, item.percent / 100) })}` : ''}
        </Text>
        <Text variant="caption" tone="muted" tabular>
          {day(t.locale, item.checkedOn)}
        </Text>
        {item.note ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {item.note}
          </Text>
        ) : null}
        {by ? (
          <Text variant="caption" tone="muted">
            {by}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * A line about a person, with the name in bold where the template puts it. In Arabic the name
 * comes first and what happened follows as nouns ("Layla Haddad: إضافة المهمة"), so the line
 * never has to pick a masculine or feminine verb for the person (UX-20).
 */
function NameFirst({ template, name, params, muted }: { template: string; name: string; params: Record<string, string>; muted?: boolean }) {
  const [before, after = ''] = template.split('{name}');
  return (
    <>
      {before ? interpolate(before, params) : null}
      <Text variant="footnote" weight="600" tone={muted ? 'muted' : undefined}>
        {name}
      </Text>
      {interpolate(after, params)}
    </>
  );
}

function ChangeEntry({ item }: { item: Extract<Item, { kind: 'change' }> }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'baseline', paddingStart: 28 + space[3] }}>
      <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
        <NameFirst template={t.m.task.activity.changeLine} name={item.actorName ?? t.m.task.someone} params={{ changes: joinList(t.locale, item.changes.map((c) => t.m.task.changes[c])) }} muted />
      </Text>
      <Text variant="caption" tone="muted" tabular>
        {dayAndTime(t.locale, item.on, item.at)}
      </Text>
    </View>
  );
}

/**
 * A comment field that offers the people on the project when "@" starts a word: arrow keys move
 * through them, Enter or Tab puts the name in, Escape closes the list.
 */
function MentionField({
  label,
  value,
  onChange,
  snapshot,
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  snapshot: PlanSnapshot;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const t = useTheme();
  const a = t.m.task.activity;
  const [caret, setCaret] = useState(value.length);
  // Where the caret goes after a name is put in, for the one render that places it there.
  const [placed, setPlaced] = useState<{ start: number; end: number } | undefined>(undefined);
  const [active, setActive] = useState(0);
  // The "@" whose list was closed, by a pick or by Escape; it stays closed until that "@" is gone.
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const listId = useRef(`mentions-${Math.random().toString(36).slice(2)}`).current;
  const query = mentionQuery(value, caret);
  const matches = useMemo(() => (query ? mentionMatches(snapshot.people, query.query) : []), [query, snapshot.people]);
  const open = !!query && matches.length > 0 && closedAt !== query.start;
  const at = Math.min(active, Math.max(0, matches.length - 1));

  const pick = (person: { name: string }) => {
    if (!open || !query) return;
    // What was typed after "@" is replaced; the text after the caret is kept once.
    const after = value.slice(query.start + 1 + query.query.length).replace(/^ /, '');
    const next = `${value.slice(0, query.start)}@${person.name} ${after}`;
    const end = query.start + person.name.length + 2;
    onChange(next);
    setCaret(end);
    setPlaced({ start: end, end });
    setClosedAt(query.start);
    setActive(0);
  };

  const onKeyPress = (e: TextInputKeyPressEvent) => {
    if (!open) return;
    const key = e.nativeEvent.key;
    const stop = () => (e as unknown as { preventDefault?: () => void }).preventDefault?.();
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      stop();
      setActive((at + (key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
    } else if (key === 'Enter' || key === 'Tab') {
      stop();
      pick(matches[at]!);
    } else if (key === 'Escape') {
      stop();
      setClosedAt(query!.start);
    }
  };

  return (
    <View style={{ gap: space[1] }}>
      <TextField
        label={label}
        labelHidden
        placeholder={placeholder}
        value={value}
        onChangeText={(text) => {
          onChange(text);
          if (closedAt !== null && text[closedAt] !== '@') setClosedAt(null);
        }}
        selection={placed}
        onSelectionChange={(e) => {
          setCaret(e.nativeEvent.selection.end);
          setPlaced(undefined);
        }}
        onKeyPress={onKeyPress}
        multiline
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={open}
        {...domProps({ 'aria-controls': open ? listId : undefined, 'aria-activedescendant': open ? `${listId}-${at}` : undefined, 'aria-autocomplete': 'list' })}
      />
      {open ? (
        <View
          {...domProps({ id: listId, role: 'listbox' })}
          aria-label={a.mentionList}
          style={{ borderRadius: radius.s, borderWidth: 1, borderColor: t.c.line, backgroundColor: t.c.raised, overflow: 'hidden' }}
        >
          {matches.map((p, i) => (
            <Press
              key={p.id}
              {...domProps({ id: `${listId}-${i}` })}
              role="option"
              aria-selected={i === at}
              tabIndex={-1}
              onPress={() => pick(p)}
              style={({ hovered }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[2],
                minHeight: t.touch ? 44 : 36,
                paddingHorizontal: space[3],
                backgroundColor: i === at ? t.c.glassSelected : hovered ? t.c.glassHover : 'transparent',
              })}
            >
              <Avatar name={p.name} size={22} />
              <Text variant="footnote" weight="600" autoDirection>
                {p.name}
              </Text>
              {p.roleTitle ? (
                <Text variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {p.roleTitle}
                </Text>
              ) : null}
            </Press>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The comment box. `compact` is the one pinned to the foot of the panel on a phone: the field with
 * Attach and Send beside it, and no picture or hint, so it takes little of the screen.
 */
export function Composer({ snapshot, task, compact = false, onSent }: { snapshot: PlanSnapshot; task: PlanTask; compact?: boolean; onSent?: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const { me, project } = useSession();
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Pending[]>([]);
  const [sending, setSending] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const a = t.m.task.activity;

  const attach = async () => {
    if (files.length >= MAX_COMMENT_FILES) {
      toast.error(interpolate(a.tooMany, { max: String(MAX_COMMENT_FILES) }));
      return;
    }
    const picked = await pickDocument(['*/*']);
    if (!picked) return;
    setAttaching(true);
    const sent = await uploadAttachment(task.id, picked);
    setAttaching(false);
    if (sent.ok) setFiles((list) => [...list, { id: sent.id, fileName: sent.fileName, fileSize: sent.fileSize }]);
    else toast.error(sent.error === 'tooLarge' ? a.tooLarge : t.m.plan.errors.generic);
  };

  const remove = async (file: Pending) => {
    setFiles((list) => list.filter((f) => f.id !== file.id));
    await client.tasks.removeAttachment.mutate({ attachmentId: file.id }).catch(() => undefined);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body && files.length === 0) return;
    setSending(true);
    try {
      await client.tasks.addComment.mutate({ taskId: task.id, body, files: files.map((f) => f.id) });
      setDraft('');
      setFiles([]);
      onSent?.();
      void qc.invalidateQueries(trpc.tasks.activity.pathFilter());
      void qc.invalidateQueries(trpc.plan.pathFilter());
      // A comment is evidence of progress: Deputy drafts an update from it for the owner to confirm.
      if (project && body && task.assignees.some((x) => x.personId === snapshot.myPersonId)) {
        void client.commitments.prepareDrafts
          .mutate({ projectId: project.id })
          .then(() => qc.invalidateQueries(trpc.commitments.drafts.pathFilter()))
          .catch(() => undefined);
      }
    } catch {
      toast.error(t.m.plan.errors.generic);
    } finally {
      setSending(false);
    }
  };

  const attached =
    files.length > 0 ? (
      <View role="list" aria-label={a.attached} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {files.map((f) => (
          <View key={f.id} role="listitem">
            <FileChip file={f} onRemove={() => void remove(f)} />
          </View>
        ))}
      </View>
    ) : null;

  if (compact) {
    return (
      <View style={{ gap: space[2] }}>
        {attached}
        <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <MentionField label={t.m.task.commentPlaceholder} placeholder={a.placeholder} value={draft} onChange={setDraft} snapshot={snapshot} />
          </View>
          <IconButton icon={PaperclipIcon} label={a.attach} onPress={() => void attach()} disabled={attaching} />
          <Button label={t.m.task.send} variant="primary" loading={sending} disabled={!draft.trim() && files.length === 0} onPress={() => void send()} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
        <Avatar name={me.user.name} size={28} />
        <View style={{ flex: 1, gap: space[2] }}>
          <MentionField label={t.m.task.commentPlaceholder} placeholder={a.placeholder} value={draft} onChange={setDraft} snapshot={snapshot} />
          {attached}
          <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', justifyContent: 'space-between' }}>
            <Button label={a.attach} icon={PaperclipIcon} variant="quiet" size="small" loading={attaching} onPress={() => void attach()} />
            <Button label={t.m.task.send} size="small" variant="primary" loading={sending} disabled={!draft.trim() && files.length === 0} onPress={() => void send()} />
          </View>
        </View>
      </View>
      <Text variant="caption" tone="muted" style={{ paddingStart: 28 + space[3] }}>
        {a.mentionHint}
      </Text>
    </View>
  );
}
