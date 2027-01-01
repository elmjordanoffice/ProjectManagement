import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { placeOrder } from '@almodeer/domain';
import { landsWords, sponsorDayWords } from '@almodeer/i18n';
import { Finishes, type ProjectEnd } from '../drawings';
import { Lines, ListPanel, Loading, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useMatters } from '../matters/data';
import { useSession, type ProjectSummary } from '../state/session';
import { readsStatus } from '../status/reads';
import { projectEnd } from './endsOf';

interface EndsOf {
  of: readonly ProjectSummary[];
  today: string;
  label: string;
  /** What is said under a project's status. Left out, it is how many things wait for the reader there. */
  noteOf?: (projectId: string) => string | null;
  /** Reads a project again, where it couldn't be read. */
  lostOf?: (projectId: string) => (() => void) | null;
}

/** Where each of the projects is heading, on one calendar, the worst first. A press opens a project on its own Today. */
export function Ends({ of, today, label, noteOf, lostOf }: EndsOf) {
  const { locale } = useLook();
  const { setProject, orgRole } = useSession();
  const [listed, setListed] = useState(false);
  const read = useQuery(useTRPC().status.finishes.queryOptions());
  const needs = useMatters(of.map((p) => p.id), !noteOf);
  const say = sponsorDayWords(locale, today);
  if (read.isPending) return <Loading blocks={[{ kind: 'drawing', height: of.length * 90 }]} />;
  const stands = new Map(read.data?.map((one) => [one.projectId, one]));
  const waits = new Map(needs.map((one) => [one.projectId, one.read.data?.matters.length ?? 0]));
  const byId = new Map(of.map((project) => [project.id, project]));
  const again = () => void read.refetch();
  const order = placeOrder(
    of.map(({ id, name }) => {
      const { status = null, contract = null } = stands.get(id) ?? {};
      return { projectId: id, name, status: status === 'finished' ? null : status, contract };
    }),
  );
  const rows = order.map(({ projectId }): ProjectEnd => {
    const waiting = waits.get(projectId) ?? 0;
    const project = byId.get(projectId)!;
    const row = projectEnd(locale, today, project, stands.get(projectId), { told: readsStatus(project.myRole, orgRole), open: { onPress: () => setProject(projectId) }, note: noteOf ? noteOf(projectId) : waiting ? say.waiting(waiting) : null });
    const onAgain = lostOf?.(projectId) ?? (read.isError && !read.data ? again : null);
    return onAgain ? { ...row, lost: { onAgain } } : row;
  });
  return (
    <>
      <Finishes today={today} label={label} projects={rows} onList={() => setListed(true)} />
      <EndsList of={rows} today={today} title={label} open={listed} onClose={() => setListed(false)} />
    </>
  );
}

/** The drawing as a list: every project with its day and what the day rests on. */
export function EndsList({ of, today, title, open, onClose }: { of: readonly ProjectEnd[]; today: string; title: string; open: boolean; onClose: () => void }) {
  const { locale } = useLook();
  const say = landsWords(locale, today);
  return (
    <ListPanel
      open={open}
      onClose={onClose}
      title={title}
      groups={[
        {
          id: 'projects',
          items: of.map((p) => {
            const { day, under } = say.projectEnds(p);
            return {
              id: p.id,
              name: p.name,
              state: p.status?.stone ?? undefined,
              note: <Lines of={[p.status?.words, p.note, p.due && !p.met && day.words !== say.due(p.due).words ? say.due(p.due).said : null]} />,
              end: (
                <View style={{ alignItems: 'flex-end' }}>
                  <Words as="note" weight="600" align="end">
                    {day.words}
                  </Words>
                  {under.map((bit) => (
                    <Words key={bit.words} as="note" weight="400" align="end" tone={bit.late ? 'lateInk' : 'mute'}>
                      {bit.words}
                    </Words>
                  ))}
                </View>
              ),
              open: p.open,
            };
          }),
        },
      ]}
    />
  );
}
