/**
 * What moved since the reader last looked at a space's home (docs/reports-and-sponsor.md section 13), in a panel: each
 * line opens its item and leaves the list, and the rest leave with "Mark all as seen". Opening the page clears nothing.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { earlierNotListedText } from '@almodeer/i18n';
import { Act, NotSaved, Panel, Row, Rows, Second, useLook, useRest, useTell, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { lineWords, movedOf, shownLines, sinceOpen, withoutOpened, type SinceLineView, type SinceView } from './lines';
import { useSinceGo } from './go';

/** The list a space's home reads, and how many are left on it. Null before the first visit is over, or with nothing new. */
export function useMoved(space: 'plan' | 'run') {
  const trpc = useTRPC();
  const { project } = useSession();
  const list = useQuery(trpc.since.list.queryOptions({ projectId: project?.id ?? '', space }, { enabled: !!project }));
  return movedOf(list.data);
}

export function MovedPanel({ space, view, onClose }: { space: 'plan' | 'run'; view: SinceView; onClose: () => void }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const go = useSinceGo();
  const tell = useTell();
  const { project, projectRole } = useSession();
  const input = { projectId: project?.id ?? '', space };
  const refresh = () => void qc.invalidateQueries({ queryKey: trpc.since.list.queryKey(input) });
  const openLine = useMutation(trpc.since.open.mutationOptions({ onSettled: refresh }));
  const markAll = useMutation(trpc.since.markAll.mutationOptions({ onSettled: refresh, onSuccess: () => (onClose(), tell(m.since.nothingNew)), meta: { saysWhy: true } }));
  const [all, setAll] = useState(false);
  const rest = useRest();
  // A line opened here leaves at once, before the server answers.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const lines = withoutOpened(view.lines, opened);
  const { shown, more } = shownLines(lines, all);
  const newest = view.newest;
  const follow = (line: SinceLineView) => {
    setOpened((was) => new Set([...was, line.id]));
    openLine.mutate({ ...input, lineId: line.id, newest: newest ?? line.at });
    onClose();
    go(sinceOpen(line.opens, projectRole));
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={m.since.title}
      foot={
        newest && shown.length > 0 ? (
          <>
            {markAll.error ? <NotSaved error={markAll.error} /> : null}
            <Second onPress={() => markAll.mutate({ ...input, newest })} waiting={markAll.isPending}>
              {m.since.markAll}
            </Second>
          </>
        ) : undefined
      }
    >
      {shown.length > 0 ? (
        <Rows label={m.since.title}>
          {shown.map((line) => {
            const { text, detail } = lineWords(locale, line, view.timeZone);
            return <Row key={line.id} landing={`since:${line.id}`} name={<Words weight="500">{text}</Words>} note={detail} open={{ onPress: () => follow(line) }} />;
          })}
        </Rows>
      ) : (
        <Words tone="mute">{m.since.nothingNew}</Words>
      )}
      {more ? <Act onPress={() => rest(`since:${lines[shown.length]!.id}`, () => setAll(true))}>{m.since.showEarlier}</Act> : null}
      {view.earlier > 0 ? (
        <Words as="note" tone="mute" style={{ marginTop: 12 }}>
          {earlierNotListedText(locale, view.earlier)}
        </Words>
      ) : null}
      {view.olderCut ? (
        <Words as="note" tone="mute" style={{ marginTop: 12 }}>
          {m.since.olderNotListed}
        </Words>
      ) : null}
    </Panel>
  );
}
