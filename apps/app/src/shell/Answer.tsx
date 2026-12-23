/**
 * Deputy's answer to one question, in search (docs/knowledge-and-archive.md sections 18.1, 18.4 and 18.5;
 * docs/ui/pages/sheets-states.md section 7): each sentence with the numbers of the records it rests on, then those records in
 * their own words, each opening at them; whether it helped, and removing it. That nothing was found and why a question isn't
 * answered are worded by code. An answer written by hand for the demo says so; one Deputy gave never does.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { askKeptDropped, frameWords, interpolate, isolate, pluralise, termName } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { RegisterKind } from '@almodeer/domain';
import { SearchAnswer, useLook, type Press, type SearchAnswerProps } from '../kit';
import { useTRPC } from '../lib/trpc';
import { day } from '../plan/format';
import { PAGE_HREF, useNav } from './nav';
import { sourcesOf, type Source } from './answerSources';

type Question = AppRouterOutputs['ask']['question'];
/** The way to an address in one of the person's projects, or in the organisation. */
export type Open = (projectId: string | null, href: string) => Press;

/** One of the person's questions, asked for again each second until it is answered. */
export function useQuestion(id: string | undefined) {
  const trpc = useTRPC();
  return useQuery(trpc.ask.question.queryOptions({ id: id ?? '' }, { enabled: !!id, refetchInterval: (q) => (q.state.data?.state === 'waiting' ? 1000 : false) }));
}

/** Why a question has no answer, and where to look or what to do instead. */
function useNone(again: () => void): (q: Question) => SearchAnswerProps['none'] {
  const { locale, m } = useLook();
  const { pages } = useNav();
  const w = frameWords(locale).search;
  const has = (key: string) => pages.some((p) => p.key === key);
  return ({ state, answer }) => {
    if (state === 'waiting') return null;
    if (state === 'failed') return { words: m.ask.failed, way: { onPress: again, words: m.common.retry } };
    if (!answer || answer.outcome === 'not_found') return { words: m.ask.notFound };
    if (answer.outcome !== 'refused') return null;
    const refusal = answer.refusal ?? 'outside_records';
    const { words, why } = w.refused[refusal];
    // What is late stands on Commitments, for everyone alike, and the likely finish on the project's health.
    if (refusal === 'person' && has('commitments')) return { words, why: why ?? undefined, way: { href: `${PAGE_HREF.commitments}?view=list&filter=risk`, words: m.find.palette.atRisk } };
    if (answer.place !== 'forecast') return { words, why: why ?? undefined };
    const page = m.sponsor.report.pages.health;
    return { words, why: interpolate(m.ask.where.forecast, { page }), way: has('health') ? { href: PAGE_HREF.health, words: page } : undefined };
  };
}

/** What a source is, and of which project where the question was about them all. */
function useWhere(everywhere: boolean): (source: Source) => string {
  const { locale, m } = useLook();
  const kinds = m.ask.sourceKinds;
  return (source) => {
    const what =
      source.kind === 'passage'
        ? source.label
          ? interpolate(kinds.passage, { ref: source.label })
          : kinds.passageNoRef
        : source.kind === 'entry'
          ? m.memory.entryKinds[(source.sub ?? 'lesson') as RegisterKind]
          : kinds[source.kind];
    const name = source.kind === 'library' ? termName(locale, { kind: source.sub ?? '', title: source.title, fields: { ...source.fields } }) : source.title;
    return [what, name, source.kind !== 'passage' && source.date ? day(locale, source.date, 'short') : null, everywhere ? source.projectName : null, source.archived ? m.ask.archived : null]
      .filter((part): part is string => !!part)
      .map((part) => (locale === 'ar' ? isolate(part) : part))
      .join(' · ');
  };
}

export function Answer({ id, lost, everywhere, open, onAgain, onRemoved }: {
  /** Absent until the question is kept. */
  id: string | undefined;
  /** It couldn't be sent. */
  lost: boolean;
  everywhere: boolean;
  open: Open;
  onAgain: () => void;
  onRemoved: () => void;
}) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const queries = useQueryClient();
  const w = frameWords(locale).search;
  const { data: q, isError: unread, refetch } = useQuestion(id);
  // That either wasn't kept is said under the answer.
  const judge = useMutation(trpc.ask.feedback.mutationOptions({ meta: { saysWhy: true }, onSuccess: () => queries.invalidateQueries({ queryKey: trpc.ask.question.queryKey({ id: id ?? '' }) }) }));
  const remove = useMutation(
    trpc.ask.remove.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: () => {
        void queries.invalidateQueries({ queryKey: trpc.ask.mine.queryKey() });
        onRemoved();
      },
    }),
  );
  const none = useNone(onAgain);
  const where = useWhere(everywhere);
  const unanswered = { sentences: [], language: locale, sources: [], judged: null } as const;
  if (lost) return <SearchAnswer {...unanswered} none={{ words: w.unsent, way: { onPress: onAgain, words: m.common.retry } }} />;
  if (!q && unread) return <SearchAnswer {...unanswered} none={{ words: w.unread, way: { onPress: () => void refetch(), words: m.common.retry } }} />;
  if (!q || q.state === 'waiting') return <SearchAnswer {...unanswered} reading={w.reading} />;
  const answered = q.answer?.outcome === 'answer' ? sourcesOf(q.answer.sentences) : { sentences: [], sources: [] };
  return (
    <SearchAnswer
      none={none(q)}
      sentences={answered.sentences}
      language={q.language}
      sources={answered.sources.map(({ source, quote, href }) => ({ quote, where: where(source), open: open(source.kind === 'org_lesson' || source.kind === 'library' ? null : source.projectId, href) }))}
      judged={q.feedback === 'helpful' ? 'helped' : q.feedback}
      onJudge={q.answer?.outcome === 'answer' ? (how) => judge.mutate({ id: q.id, event: how === 'helped' ? 'helpful' : 'wrong' }) : undefined}
      onRemove={() => remove.mutate({ id: q.id })}
      unsaved={judge.isError || remove.isError}
      notice={q.handWritten ? m.ask.handWritten : null}
    />
  );
}

/** What stands at an answer's foot: how many records it rests on, and what was kept of it where some was dropped; and where a question got none, what an answer comes from. */
export function useAnswerFoot(q: Question | undefined): string | undefined {
  const { locale } = useLook();
  if (q?.answer?.outcome !== 'answer') return q?.answer ? frameWords(locale).search.only[q.scope === 'project' ? 'here' : 'everywhere'] : undefined;
  const { sentences, kept, dropped } = q.answer;
  const { records } = sourcesOf(sentences);
  return [pluralise(locale, frameWords(locale).search.sources, records), askKeptDropped(locale, kept, dropped)].filter(Boolean).join(' ');
}
