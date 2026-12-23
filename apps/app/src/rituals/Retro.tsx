/**
 * The retrospective as a record (docs/delivery-and-agile.md section 10.3), at
 * `/run/sprint/[number]/retrospective`, offered from the sprint's last day: last time's tries with
 * what each became, then three lists of notes. A note carries no name for anyone but its author, who
 * sees "Yours" on it; a "What we will try" note becomes a task in the next sprint, and a "What held
 * us back" or "What we will try" note a draft lesson, each with one tap. The counts read as counts.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { RETRO_LISTS, type RetroList } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, isolate, retroSentenceText, sprintName, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, MoreActions, PageBack, PageHeader, PageSkeleton, RadioGroup, Sheet, Tag, Text, TextField, useToast, type MoreAction } from '../ui';
import { DateField } from '../plan/DatePicker';
import { ritualsErrorText, useProjectId, useRefreshRituals, type RetroView } from './data';
import { sprintLabel } from '../sprints/words';
import { useSprintNumber } from './Review';
import { usePlanLive } from '../plan/data';

const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);

type Note = RetroView['lists'][RetroList][number];

/**
 * What the lists of notes read: a sprint's retrospective, or one of continuous flow (section 14.1),
 * whose notes become lessons and never a task, as no sprint holds one.
 */
export interface RetroLists {
  lists: Record<RetroList, readonly Note[]>;
  can: { add: boolean; convert: boolean };
  retrospective: { id: string } | null;
  next?: RetroView['next'];
  people?: RetroView['people'];
}

/**
 * "Held on", the record's own field. Recording it first starts the retrospective, so notes can be added;
 * from then the day, like each note, is saved as soon as it is chosen, with no Save button that would
 * seem to hold back the rest of the page (section 10.3).
 */
function HeldOn({ view }: { view: RetroView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const [heldOn, setHeldOn] = useState(view.retrospective?.heldOn ?? view.sprint.endsOn);
  const save = useMutation({
    mutationFn: (day: string) => client.retrospective.save.mutate({ projectId, sprintId: view.sprint.id, heldOn: day, version: view.retrospective?.version ?? null }),
    onSuccess: async () => {
      await refresh();
      toast.success(t.m.rituals.retro.saved);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const recorded = !!view.retrospective;
  const field = (
    <DateField
      label={t.m.agile.review.heldOn}
      value={heldOn}
      onChange={(iso) => {
        const day = iso ?? view.sprint.endsOn;
        setHeldOn(day);
        if (recorded && day !== view.retrospective?.heldOn) save.mutate(day);
      }}
      days={{ today: view.today, weekStart: view.weekStart }}
      help={recorded ? t.m.rituals.retro.savedAsYouGo : undefined}
    />
  );
  return (
    <Card>
      <View style={{ gap: space[3] }} testID="retro-held-on">
        {field}
        {recorded ? null : (
          <View style={{ alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
            <Button label={t.m.rituals.records.recordRetrospective} variant="primary" block={t.layout === 'phone'} loading={save.isPending} onPress={() => save.mutate(heldOn)} />
          </View>
        )}
      </View>
    </Card>
  );
}

/** "Make it a task in Sprint {n}", with who will do it chosen. */
function TaskSheet({ note, view, onClose }: { note: Note; view: RetroLists; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const r = t.m.rituals.retro;
  const next = view.next!;
  const sprint = sprintLabel(t.locale, next);
  const [owner, setOwner] = useState<string>('none');
  const make = useMutation({
    mutationFn: () => client.retrospective.toTask.mutate({ projectId, noteId: note.id, sprintId: next.id, ownerId: owner === 'none' ? null : owner }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(r.madeTask, { sprint }));
      onClose();
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(r.taskTitle, { sprint })}
      description={note.text}
      footer={<Button label={interpolate(r.taskTitle, { sprint })} variant="primary" loading={make.isPending} onPress={() => make.mutate()} />}
    >
      <RadioGroup label={r.owner} value={owner} options={[{ value: 'none', label: r.noOwner }, ...(view.people ?? []).map((p) => ({ value: p.id, label: own(t.locale, p.name) }))]} onChange={setOwner} />
    </Sheet>
  );
}

function NoteRow({ note, view }: { note: Note; view: RetroLists }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const r = t.m.rituals.retro;
  const w = t.m.agile.retro;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);
  const [task, setTask] = useState(false);
  const after = async (message?: string) => {
    await refresh();
    if (message) toast.success(message);
  };
  const edit = useMutation({
    mutationFn: () => client.retrospective.editNote.mutate({ projectId, noteId: note.id, text: text.trim(), version: note.version }),
    onSuccess: async () => {
      setEditing(false);
      await after();
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const remove = useMutation({ mutationFn: () => client.retrospective.removeNote.mutate({ projectId, noteId: note.id }), onSuccess: () => after(r.removed), onError: (e) => toast.error(ritualsErrorText(t.m, e)) });
  const lesson = useMutation({ mutationFn: () => client.retrospective.toLesson.mutate({ projectId, noteId: note.id }), onSuccess: () => after(r.madeLesson), onError: (e) => toast.error(ritualsErrorText(t.m, e)) });
  const actions: MoreAction[] = [];
  if (!note.became && view.can.convert) {
    if (note.becomes.includes('task') && view.next) actions.push({ key: 'task', label: interpolate(w.makeTask, { number: formatNumber(t.locale, view.next.number) }), onPress: () => setTask(true) });
    if (note.becomes.includes('lesson')) actions.push({ key: 'lesson', label: w.makeLesson, onPress: () => lesson.mutate() });
  }
  if (note.yours && !note.became) {
    actions.push({ key: 'edit', label: r.edit, onPress: () => setEditing(true) });
    actions.push({ key: 'remove', label: r.remove, destructive: true, onPress: () => remove.mutate() });
  }
  const became = note.became
    ? note.became.kind === 'task'
      ? interpolate(r.becameTask, { sprint: note.became.sprint !== null ? sprintLabel(t.locale, { number: note.became.sprint, name: null }) : '' })
      : r.becameLesson
    : null;
  return (
    <View role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start', paddingVertical: space[3] }}>
      <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
        {editing ? (
          <View style={{ gap: space[2] }}>
            <TextField label={r.edit} value={text} onChangeText={setText} maxLength={300} multiline />
            <View style={{ flexDirection: 'row', gap: space[2] }}>
              <Button label={r.save} variant="secondary" size="small" disabled={!text.trim()} loading={edit.isPending} onPress={() => edit.mutate()} />
              <Button label={t.m.common.cancel} variant="quiet" size="small" onPress={() => setEditing(false)} />
            </View>
          </View>
        ) : (
          <Text variant="body" autoDirection>
            {note.text}
          </Text>
        )}
        {note.yours || became ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
            {note.yours ? <Tag label={w.yours} outline /> : null}
            {became ? (
              <Text variant="footnote" tone="muted">
                {became}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {actions.length > 0 && !editing ? <MoreActions label={note.text.slice(0, 60)} actions={actions} /> : null}
      {task ? <TaskSheet note={note} view={view} onClose={() => setTask(false)} /> : null}
    </View>
  );
}

/** One of the three lists, with its own add field at its foot. */
export function NoteList({ list, view }: { list: RetroList; view: RetroLists }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const r = t.m.rituals.retro;
  const name = t.m.agile.retro.lists[list];
  const [text, setText] = useState('');
  const add = useMutation({
    mutationFn: () => client.retrospective.addNote.mutate({ projectId, retrospectiveId: view.retrospective!.id, list, text: text.trim() }),
    onSuccess: async () => {
      setText('');
      await refresh();
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const notes = view.lists[list];
  return (
    <View style={{ gap: space[2] }} testID={`retro-${list}`}>
      <Text variant="headline" level={2}>
        {name}
      </Text>
      <Card>
        <View style={{ gap: space[2] }}>
          {notes.length === 0 ? (
            <Text variant="body" tone="muted">
              {r.emptyList}
            </Text>
          ) : (
            <View role="list" aria-label={name}>
              {notes.map((n) => (
                <NoteRow key={n.id} note={n} view={view} />
              ))}
            </View>
          )}
          {view.can.add ? (
            <View style={{ gap: space[2] }}>
              <TextField label={interpolate(r.addTo, { list: name })} value={text} onChangeText={setText} maxLength={300} multiline />
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={r.addNote} variant="secondary" size="small" disabled={!text.trim()} loading={add.isPending} onPress={() => add.mutate()} />
              </View>
            </View>
          ) : null}
        </View>
      </Card>
    </View>
  );
}

export function RetroScreen() {
  usePlanLive();
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const projectId = useProjectId();
  const number = useSprintNumber();
  const query = useQuery(trpc.retrospective.get.queryOptions({ projectId, number: number ?? 1 }, { enabled: !!projectId && number !== null, retry: false }));
  const back = <PageBack label={number ? sprintName(t.locale, number) : t.m.agile.pages.sprint} onPress={() => router.push((number ? `/run/sprint/${number}` : '/run/sprint') as Href)} />;
  if (query.isPending) return <PageSkeleton rows={4} />;
  if (!query.data) return <ErrorState message={ritualsErrorText(t.m, query.error)} onRetry={() => void query.refetch()} />;
  const v = query.data;
  const r = t.m.rituals.retro;
  const w = t.m.agile.retro;
  const sprint = sprintLabel(t.locale, v.sprint);
  const record = !v.sprint.offered && !v.retrospective ? (
    <Text variant="body" tone="muted">
      {interpolate(r.notYet, { date: formatDate(t.locale, v.sprint.endsOn, 'long') })}
    </Text>
  ) : v.can.record ? (
    <HeldOn key={v.retrospective?.version ?? 'new'} view={v} />
  ) : v.retrospective ? (
    <Text variant="footnote" tone="muted">
      {`${t.m.agile.review.heldOn}: ${formatDate(t.locale, v.retrospective.heldOn, 'long')} · ${interpolate(t.m.rituals.review.readOnly, { name: own(t.locale, v.retrospective.recordedBy) })}`}
    </Text>
  ) : null;
  // On a phone, once the retrospective is recorded, its lists come first and the day it was held after them.
  const recordLast = t.layout === 'phone' && !!v.retrospective;
  return (
    <View style={{ gap: space[5] }}>
      {back}
      <PageHeader title={interpolate(r.title, { sprint })} />
      {/* The record's answer first, on every screen: "1 helped, 1 held us back, 1 to try." (section 10.3) */}
      {v.retrospective ? (
        <Text variant="title2" level={2} testID="retro-sentence">
          {retroSentenceText(t.locale, v.counts)}
        </Text>
      ) : null}
      {recordLast ? null : record}
      <View style={{ gap: space[2] }}>
        <Text variant="headline" level={2}>
          {w.lastTries}
        </Text>
        <Card>
          {v.lastTries.length === 0 ? (
            <Text variant="body" tone="muted">
              {r.noTries}
            </Text>
          ) : (
            <View role="list" aria-label={w.lastTries} style={{ gap: space[3] }}>
              {v.lastTries.map((x) => (
                <View key={x.noteId} role="listitem" style={{ gap: space[1] }}>
                  <Text variant="body" autoDirection>
                    {x.text}
                  </Text>
                  <Text variant="footnote" tone={x.state === 'done' ? 'success' : 'muted'}>
                    {w.tryStates[x.state]}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      </View>
      {v.retrospective ? (
        <>
          <Text variant="footnote" tone="muted" testID="retro-no-name">
            {r.noName}
          </Text>
          {RETRO_LISTS.map((list) => (
            <NoteList key={list} list={list} view={v} />
          ))}
        </>
      ) : null}
      {recordLast ? record : null}
    </View>
  );
}
