import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import type { TodayDigest, TodayProject } from '@almodeer/domain';
import { Act, Acts, Answers, Done, Loading, NotLoaded, NotSaved, Panel, useLanding, useLook, Words, type Way } from '../../kit';
import { useRefreshKnowledge } from '../../knowledge/data';
import { RiskPanel } from '../../knowledge/page/RiskPanel';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDid } from '../../state/history';
import type { RowAt } from './across';
import { useOpens } from './useOpens';

interface Offered {
  project: Pick<TodayProject, 'id' | 'name'>;
  lessonId: string;
  title: string;
  nextTime: string | null;
  from: string;
  /** It is something that worked, so it isn't offered as a risk. */
  saved: boolean;
}
type Said = 'useful' | 'risk' | 'not_relevant';
type Told = Record<string, { said: Said; riskId: string | null; undo?: () => void }>;

const idOf = (of: Offered) => `${of.project.id} ${of.lessonId}`;
const landingOf = (of: Offered) => `lesson ${idOf(of)}`;

/** The lessons of earlier projects that fit these: the way to them, and the panel they are answered in. Answered, one stays there with its answer until the page is left. */
export function useLessons(digests: readonly TodayDigest[], at: RowAt): { way: Way | null; panels: ReactNode } {
  const { all } = at;
  const offers = digests.flatMap(({ project, offers: of }) => (of?.lesson ? [{ project, score: of.lesson.score, count: 1 + of.moreLessons }] : [])).sort((a, b) => b.score - a.score);
  const [told, setTold] = useState<Told>({});
  // The panel of all of them, and the one it opens at, which was answered in a panel of its own.
  const [every, setEvery] = useState<{ at: string | null } | null>(null);
  // A panel takes the place of another, and one that stood within it would go with it. So the one that puts a risk into words stands here, beside the panel of all of them.
  const [risk, setRisk] = useState<Offered | null>(null);
  const land = useLanding();
  useEffect(() => {
    if (every?.at) land(every.at);
  }, [every, land]);
  const waiting = offers.reduce((n, offer) => n + offer.count, 0);
  const tell = (of: Offered, said: Told[string] | null) => setTold(({ [idOf(of)]: _, ...was }) => (said ? { ...was, [idOf(of)]: said } : was));
  return {
    way: waiting ? { words: all.lessonsOf(waiting), onPress: () => setEvery({ at: null }) } : null,
    panels: (
      <>
        <Panel open={!!every} onClose={() => setEvery(null)} title={all.lesson.all}>
          {every ? <EveryLesson of={offers.map(({ project }) => project)} told={told} onTold={tell} onRisk={(of) => (setEvery(null), setRisk(of))} at={at} /> : null}
        </Panel>
        {risk ? (
          <RiskPanel
            key={landingOf(risk)}
            of={{ lessonId: risk.lessonId, title: risk.title, nextTime: risk.nextTime, projectName: risk.from }}
            projectId={risk.project.id}
            back={{ words: all.lesson.all, onPress: () => (setRisk(null), setEvery({ at: null })) }}
            onClose={() => setRisk(null)}
            onMade={(riskId) => {
              tell(risk, { said: 'risk', riskId });
              setRisk(null);
              setEvery({ at: landingOf(risk) });
            }}
          />
        ) : null}
      </>
    ),
  };
}

/** Every lesson offered and not answered yet, project by project. */
function EveryLesson({ of, told, onTold, onRisk, at }: { of: readonly Offered['project'][]; told: Told; onTold: (of: Offered, said: Told[string] | null) => void; onRisk: (of: Offered) => void; at: RowAt }) {
  const trpc = useTRPC();
  const { c } = useLook();
  // The projects the panel opened with: one whose lessons are all answered stays while it is open.
  const [projects] = useState(of);
  const reads = useQueries({ queries: projects.map(({ id }) => trpc.lessons.offers.queryOptions({ projectId: id })) });
  const lost = reads.find((read) => read.isError && !read.data);
  if (lost) return <NotLoaded error={lost.error} onRetry={() => void lost.refetch()} />;
  if (reads.some((read) => !read.data)) return <Loading blocks={[{ kind: 'rows', count: 3 }]} />;
  const lessons = projects.flatMap((project, i) => reads[i]!.data!.offers.map((o) => ({ answered: o.answer !== null, project, lessonId: o.lessonId, title: o.title, nextTime: o.nextTime, saved: o.saved, from: o.projectName }))).filter((one) => !one.answered || told[idOf(one)]);
  return (
    <View role="list">
      {lessons.map((one, i) => (
        <View key={idOf(one)} role="listitem" style={{ paddingVertical: 20, ...(i ? { borderTopWidth: 1, borderColor: c.hair } : { paddingTop: 4 }) }}>
          <Lesson of={one} told={told[idOf(one)] ?? null} onTold={(said) => onTold(one, said)} onRisk={() => onRisk(one)} at={at} />
        </View>
      ))}
    </View>
  );
}

/** What was learned, where, for whom, and whether it fits. */
function Lesson({ of, told, onTold, onRisk, at: { all } }: { of: Offered; told: Told[string] | null; onTold: (said: Told[string] | null) => void; /** What may happen here is asked in a panel of its own. */ onRisk: () => void; at: RowAt }) {
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const refresh = useRefreshKnowledge();
  const did = useDid();
  const opens = useOpens()(of.project.id);
  const at = { projectId: of.project.id, lessonId: of.lessonId };
  const key = landingOf(of);
  const land = useLanding();
  const answer = useMutation({
    mutationKey: [['lessons', 'answer']],
    mutationFn: async (said: Exclude<Said, 'risk'>): Promise<Told[string]> => {
      const send = async () => {
        await client.lessons.answer.mutate({ ...at, answer: said });
      };
      await send();
      const kept: Told[string] = {
        said,
        riskId: null,
        undo: did(
          all.lesson.told[said],
          async () => {
            await client.lessons.takeBack.mutate(at);
            // In the list of all of them it waits for an answer again before that is read.
            qc.setQueryData(trpc.lessons.offers.queryKey({ projectId: at.projectId }), (was) => was && { ...was, offers: was.offers.map((o) => (o.lessonId === at.lessonId ? { ...o, answer: null } : o)) });
            onTold(null);
            await refresh();
          },
          async () => {
            await send();
            onTold(kept);
            await refresh();
          },
        ),
      };
      return kept;
    },
    meta: { saysWhy: true },
    onSuccess: (kept) => {
      onTold(kept);
      land(key);
      return refresh();
    },
  });
  return (
    <View>
      <Words record="longer">{of.title}</Words>
      <Words as="note" tone="mute">
        {all.fromFor(of.from, of.project.name)}
      </Words>
      <View style={{ marginTop: 12 }}>
        {told ? (
          <Acts>
            <Done words={all.lesson.told[told.said]} undo={told.undo} landing={key} />
            {told.riskId ? (
              <Act small {...opens.href(`/plan/risks?entry=${told.riskId}`)}>
                {all.lesson.openRisk}
              </Act>
            ) : null}
          </Acts>
        ) : (
          <Answers label={all.lesson.label} answers={(['useful', 'risk', 'not_relevant'] as const).filter((id) => id !== 'risk' || !of.saved).map((id) => ({ id, words: all.lesson.answers[id] }))} chosen={answer.isPending ? answer.variables : null} onAnswer={(said) => (answer.isPending ? undefined : said === 'risk' ? onRisk() : answer.mutate(said))} />
        )}
      </View>
      {answer.error ? <NotSaved error={answer.error} /> : null}
    </View>
  );
}
