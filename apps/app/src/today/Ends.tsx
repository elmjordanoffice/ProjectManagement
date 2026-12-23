import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { landsWords, sponsorDayWords } from '@almodeer/i18n';
import { Finishes, type ProjectEnd } from '../drawings';
import { Lines, ListPanel, Loading, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useMatters } from '../matters/data';
import { useSession, type ProjectSummary } from '../state/session';
import { projectEnd } from './endsOf';

/** Where each of the projects is heading, on one calendar. A press opens a project on its own Today. */
export function Ends({ of, today, label }: { of: readonly ProjectSummary[]; today: string; label: string }) {
  const { locale } = useLook();
  const { setProject } = useSession();
  const [listed, setListed] = useState(false);
  const read = useQuery(useTRPC().status.finishes.queryOptions());
  const needs = useMatters(of.map((p) => p.id));
  const say = sponsorDayWords(locale, today);
  if (read.isPending) return <Loading blocks={[{ kind: 'drawing', height: of.length * 90 }]} />;
  const rows = of.map((project, i): ProjectEnd => {
    const waits = needs[i]!.read.data?.matters.length ?? 0;
    const row = projectEnd(locale, today, project, read.data?.find((one) => one.projectId === project.id), { open: { onPress: () => setProject(project.id) }, note: waits ? say.waiting(waits) : null });
    return read.isError && !read.data ? { ...row, lost: { onAgain: () => void read.refetch() } } : row;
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
              state: p.status?.stone,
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
