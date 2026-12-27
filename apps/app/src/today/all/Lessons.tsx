import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueries } from '@tanstack/react-query';
import type { TodayDigest, TodayProject } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { Act, Acts, Answers, Done, Loading, NotLoaded, NotSaved, Panel, Tile, useLanding, useLook, Words } from '../../kit';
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

/** A lesson of an earlier project that fits one of these, the best of each first. Answered, it stays with its answer until the page is left. */
export function LessonTile({ digests, at, size }: { digests: readonly TodayDigest[]; at: RowAt; size: TileSize }) {
  const { layout } = useLook();
  const { all } = at;
  const offers = digests.flatMap(({ project, offers: of }) => (of?.lesson ? [{ project, lessonId: of.lesson.lessonId, title: of.lesson.title, nextTime: of.lesson.nextTime, saved: of.lesson.saved, from: of.lesson.projectName, score: of.lesson.score, more: of.moreLessons }] : [])).sort((a, b) => b.score - a.score);
  const [told, setTold] = useState<Told>({});
  // The one that was shown first keeps its place, answered or not.
  const [first, setFirst] = useState<Offered | null>(null);
  if (!first && offers[0]) setFirst(offers[0]);
  const [open, setOpen] = useState(false);
  if (!first) return null;
  const waiting = offers.reduce((n, offer) => n + 1 + offer.more, 0);
  const more = waiting - (offers.some((offer) => idOf(offer) === idOf(first)) ? 1 : 0);
  const tell = (of: Offered, said: Told[string] | null) => setTold(({ [idOf(of)]: _, ...was }) => (said ? { ...was, [idOf(of)]: said } : was));
  return (
    <Tile size={size} name={all.lesson.title} open={more > 0 ? { words: all.moreLessons(more), onPress: () => setOpen(true) } : undefined}>
      <View style={{ marginTop: 6 }}>
        <Lesson of={first} told={told[idOf(first)] ?? null} onTold={(said) => tell(first, said)} at={at} folded={layout === 'phone'} />
      </View>
      <Panel open={open} onClose={() => setOpen(false)} title={all.lesson.all}>
        {open ? <EveryLesson of={offers.map(({ project }) => project)} told={told} onTold={tell} at={at} /> : null}
      </Panel>
    </Tile>
  );
}

/** Every lesson offered and not answered yet, project by project. */
function EveryLesson({ of, told, onTold, at }: { of: readonly Offered['project'][]; told: Told; onTold: (of: Offered, said: Told[string] | null) => void; at: RowAt }) {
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
          <Lesson of={one} told={told[idOf(one)] ?? null} onTold={(said) => onTold(one, said)} at={at} />
        </View>
      ))}
    </View>
  );
}

/** What was learned, where, for whom, and whether it fits. */
function Lesson({ of, told, onTold, at: { all }, folded = false }: { of: Offered; told: Told[string] | null; onTold: (said: Told[string] | null) => void; at: RowAt; /** Its answers wait behind a press, where the page is long. */ folded?: boolean }) {
  const client = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const did = useDid();
  const opens = useOpens()(of.project.id);
  const [asked, setAsked] = useState(!folded);
  const [words, setWords] = useState(false);
  const at = { projectId: of.project.id, lessonId: of.lessonId };
  const key = `lesson ${idOf(of)}`;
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
        ) : asked ? (
          <Answers label={all.lesson.label} answers={(['useful', 'risk', 'not_relevant'] as const).filter((id) => id !== 'risk' || !of.saved).map((id) => ({ id, words: all.lesson.answers[id] }))} chosen={answer.isPending ? answer.variables : null} onAnswer={(said) => (answer.isPending ? undefined : said === 'risk' ? setWords(true) : answer.mutate(said))} />
        ) : (
          <Act small onPress={() => setAsked(true)}>
            {all.lesson.fits}
          </Act>
        )}
      </View>
      {answer.error ? <NotSaved error={answer.error} /> : null}
      {words ? (
        <RiskPanel
          of={{ lessonId: of.lessonId, title: of.title, nextTime: of.nextTime, projectName: of.from }}
          projectId={of.project.id}
          onClose={() => setWords(false)}
          onMade={(riskId) => {
            setWords(false);
            onTold({ said: 'risk', riskId });
            land(key);
          }}
        />
      ) : null}
    </View>
  );
}
