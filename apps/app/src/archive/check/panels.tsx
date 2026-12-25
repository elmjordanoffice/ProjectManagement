/** What the page about the archive asks for: the reason a check can stay open, archiving, and restoring. Each waits for the server. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { archiveCheckLine, archivePageWords, isolate, pluralise } from '@almodeer/i18n';
import { Named, Ticks } from '../../documents/FileFields';
import { Brought } from '../../drafts/Brought';
import { useForm, type Form } from '../../drafts/useDraft';
import { Face } from '../../drawings';
import { Act, Acts, Field, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, useLook, useTell, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui';
import { useArchiveRefresh, type ArchiveCheck } from '../data';
import type { CheckLine } from './ways';

/** As long as the server keeps of a reason. */
const LONGEST = 500;

interface Asking {
  title: string;
  sub?: string;
  go: string;
  /** Why it can't be done yet. */
  needs: string | null;
  waiting: boolean;
  error: unknown;
  onGo: () => void;
  onClose: () => void;
  /** What is typed in it, which is back when the panel is. */
  form: Pick<Form<object>, 'back'>;
  children: ReactNode;
}

function Asks({ title, sub, go, needs, waiting, error, onGo, onClose, form, children }: Asking) {
  const { m } = useLook();
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      sub={sub}
      foot={
        <>
          <Acts>
            <Go waiting={waiting} notYet={needs} onPress={onGo}>
              {go}
            </Go>
            {needs ? null : <Act onPress={onClose}>{m.common.cancel}</Act>}
          </Acts>
          {error ? <NotSaved error={error} /> : null}
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Brought of={form} />
        {children}
      </View>
    </Panel>
  );
}

/** Tells what was done once the page has it, and closes. */
function useDone(words: string, onClose: () => void) {
  const refresh = useArchiveRefresh();
  const tell = useTell();
  return async () => {
    await refresh();
    tell(words);
    onClose();
  };
}

export function AnswerPanel({ line, onClose }: { line: CheckLine; onClose: () => void }) {
  const { locale } = useLook();
  const w = archivePageWords(locale).why;
  const trpc = useTRPC();
  const { project } = useSession();
  const form = useForm('archiveReason', line.check, { words: '' });
  const { words: reason } = form.written;
  const keep = useMutation(trpc.archive.dismissCheck.mutationOptions({ onSuccess: useDone(w.kept, onClose) }));
  return (
    <Asks title={w.title} go={w.go} needs={reason.trim() ? null : w.needs} waiting={keep.isPending} error={keep.error} onGo={() => void keep.mutateAsync({ projectId: project!.id, check: line.check, reason: reason.trim() }).then(form.letGo, () => undefined)} onClose={onClose} form={form}>
      <Words>{archiveCheckLine(locale, line)}</Words>
      <Field kind="lines" label={w.label} help={w.help} value={reason} onChange={(v) => form.set({ words: v.slice(0, LONGEST) })} />
    </Asks>
  );
}

export function ArchivePanel({ of, onClose }: { of: ArchiveCheck; onClose: () => void }) {
  const { locale } = useLook();
  const w = archivePageWords(locale).close;
  const trpc = useTRPC();
  const { project } = useSession();
  const form = useForm('archiveReason', 'archive', { words: '' });
  const { words: note } = form.written;
  const archive = useMutation(trpc.archive.archive.mutationOptions({ onSuccess: useDone(w.done, onClose) }));
  const { gaps } = of.summary;
  return (
    <Asks title={w.title} go={w.go} needs={gaps && !note.trim() ? w.needs : null} waiting={archive.isPending} error={archive.error} onGo={() => void archive.mutateAsync({ projectId: project!.id, note: note.trim() || null }).then(form.letGo, () => undefined)} onClose={onClose} form={form}>
      <View style={{ gap: 8 }}>
        <Words>{w.readOnly}</Words>
        <Words>{w.ours}</Words>
        {of.talked ? <Words>{w.messagesStay}</Words> : null}
        {of.guests.length ? null : <Words>{w.none}</Words>}
        {of.invitations ? <Words>{pluralise(locale, w.invitations, of.invitations)}</Words> : null}
      </View>
      {of.guests.length ? (
        <Named title={w.lose} note={w.loseNote}>
          <Rows label={w.lose}>
            {of.guests.map((g) => (
              <Row key={`${g.party} ${g.name}`} face={<Face initials={initialsOf(g.name)} side="client" size="small" />} name={g.name} plain note={g.party ? isolate(g.party) : undefined} />
            ))}
          </Rows>
        </Named>
      ) : null}
      {gaps ? <Field kind="lines" label={pluralise(locale, w.label, gaps)} help={w.help} value={note} onChange={(v) => form.set({ words: v.slice(0, LONGEST) })} /> : null}
    </Asks>
  );
}

export function RestorePanel({ onClose }: { onClose: () => void }) {
  const { locale } = useLook();
  const w = archivePageWords(locale).restore;
  const trpc = useTRPC();
  const { project } = useSession();
  const form = useForm('archiveReason', 'restore', { words: '', back: [] as string[] });
  const { words: note, back } = form.written;
  const lost = useQuery(trpc.archive.restoreSheet.queryOptions({ projectId: project!.id }));
  const restore = useMutation(trpc.archive.restore.mutationOptions({ onSuccess: useDone(w.done, onClose) }));
  const guests = lost.data?.guests ?? [];
  return (
    <Asks title={w.title} go={w.confirm} needs={note.trim() ? null : w.needs} waiting={restore.isPending} error={restore.error} onGo={() => void restore.mutateAsync({ projectId: project!.id, note: note.trim(), guests: back, managerId: null }).then(form.letGo, () => undefined)} onClose={onClose} form={form}>
      <Words>{w.note}</Words>
      <Field kind="lines" label={w.label} value={note} onChange={(v) => form.set({ words: v.slice(0, LONGEST) })} />
      <Named title={w.guests} note={lost.data ? (guests.length ? w.guestsNote : w.none) : undefined}>
        {lost.isPending ? <Loading blocks={[{ kind: 'rows', count: 1 }]} /> : null}
        {lost.isError && !lost.data ? <NotLoaded error={lost.error} onRetry={() => void lost.refetch()} /> : null}
        {guests.length ? (
          <Ticks
            label={w.guests}
            of={guests.map((g) => ({ id: g.userId, words: g.name, record: true, face: <Face initials={initialsOf(g.name)} side="client" size="small" />, note: g.party ?? undefined, on: back.includes(g.userId) }))}
            onFlip={(id) => form.set({ back: back.includes(id) ? back.filter((x) => x !== id) : [...back, id] })}
          />
        ) : null}
      </Named>
    </Asks>
  );
}
