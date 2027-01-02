/**
 * Deputy's answer to one question, in search (docs/knowledge-and-archive.md sections 18.1, 18.4 and 18.5;
 * docs/ui/pages/sheets-states.md section 7): each sentence with the numbers of the records it rests on, then those records in
 * their own words, each opening at them; whether it helped, and removing it. That nothing was found and why a question isn't
 * answered are worded by code. An answer written by hand for the demo says so; one Deputy gave never does.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { askKeptDropped, askSource, finishedText, frameWords, interpolate, pluralise, termName } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { RegisterKind } from '@almodeer/domain';
import { AnswerActs, SearchAnswer, useLook, type Press, type SearchAnswerProps } from '../kit';
import { whyRefused } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useFinish } from '../plan/finish';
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

/** What the search that Ask ran found: how many lines, or that they are still looked for or couldn't be read. */
export type Lines = number | 'looking' | 'unread';

/** Why a question has no answer, and where to look, in the project it was asked of, or what to do instead. Where lines were found all the same, it never says that there are none. */
function useNone(again: () => void, lines: Lines, projectId: string | null, open: Open): (q: Question) => SearchAnswerProps['none'] {
  const { locale, m } = useLook();
  const { pages } = useNav();
  const w = frameWords(locale).search;
  const has = (key: string) => pages.some((p) => p.key === key);
  const { finish } = useFinish(projectId ?? undefined);
  const to = (href: string, words: string) => ({ words, ...open(projectId, href) });
  return ({ state, answer }) => {
    if (state === 'waiting') return null;
    if (state === 'failed') return { words: m.ask.failed, way: { onPress: again, words: m.common.retry } };
    if (!answer || answer.outcome === 'not_found') return lines === 0 ? { words: m.ask.notFound } : typeof lines === 'number' ? { words: pluralise(locale, m.ask.matching, lines), over: true } : { words: m.ask.unanswered };
    if (answer.outcome !== 'refused') return null;
    const refusal = answer.refusal ?? 'outside_records';
    const { words, why } = w.refused[refusal];
    // What is late stands on Commitments, for everyone alike, and the likely finish on the project's health.
    if (refusal === 'person' && has('commitments')) return { words, why: why ?? undefined, way: to(`${PAGE_HREF.commitments}?view=list&filter=risk`, m.find.palette.atRisk) };
    if (refusal === 'not_a_question' && has('notHeard')) return { words, why: interpolate(m.ask.where.letter, { page: m.notHeard.title }), way: to(PAGE_HREF.notHeard, m.notHeard.title) };
    if (answer.place !== 'forecast') return { words, why: why ?? undefined };
    const page = m.sponsor.report.pages.health;
    const health = has('health') ? to(PAGE_HREF.health, page) : undefined;
    // What is finished has no likely finish left to look for.
    if (projectId && finish?.finished) return { words: finishedText(locale, finish.finished.on, finish.finished.days), way: health };
    return { words, why: interpolate(m.ask.where.forecast, { page }), way: health };
  };
}

/** What a source is, and of which project where the question was about them all. */
function useWhere(everywhere: boolean): (source: Source) => { where: string; names: string[] } {
  const { locale, m } = useLook();
  const kinds = m.ask.sourceKinds;
  return (source) =>
    askSource(locale, {
      kind:
        source.kind === 'passage'
          ? source.label
            ? interpolate(kinds.passage, { ref: source.label })
            : kinds.passageNoRef
          : source.kind === 'entry'
            ? m.memory.entryKinds[(source.sub ?? 'lesson') as RegisterKind]
            : kinds[source.kind],
      name: source.kind === 'library' ? termName(locale, { kind: source.sub ?? '', title: source.title, fields: { ...source.fields } }) : source.title,
      day: source.kind !== 'passage' && source.date ? day(locale, source.date, 'short') : null,
      project: everywhere ? source.projectName : null,
      archived: source.archived ? m.ask.archived : null,
    });
}

/** What can be done with a question that was answered or wasn't: saying whether it helped, and removing it. That either wasn't kept is said beside them. */
function useActsOf(q: Question | undefined, onRemoved: () => void): Omit<SearchAnswerProps, 'sentences' | 'language' | 'sources'> {
  const trpc = useTRPC();
  const queries = useQueryClient();
  const judge = useMutation(trpc.ask.feedback.mutationOptions({ meta: { saysWhy: true }, onSuccess: () => queries.invalidateQueries({ queryKey: trpc.ask.question.queryKey({ id: q?.id ?? '' }) }) }));
  const remove = useMutation(
    trpc.ask.remove.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: () => {
        void queries.invalidateQueries({ queryKey: trpc.ask.mine.queryKey() });
        onRemoved();
      },
    }),
  );
  if (!q) return { judged: null };
  return {
    judged: q.feedback === 'helpful' ? 'helped' : q.feedback,
    onJudge: q.answer?.outcome === 'answer' ? (how) => judge.mutate({ id: q.id, event: how === 'helped' ? 'helpful' : 'wrong' }) : undefined,
    onRemove: () => remove.mutate({ id: q.id }),
    unsaved: [judge, remove].some((sent) => sent.isError && sent.variables.id === q.id),
    // Why there is no answer is worded by code, and the lines that match are records, so neither was written by hand.
    demo: q.handWritten && q.answer?.outcome === 'answer',
  };
}

export function Answer({ id, unsent, lines, everywhere, open, onAgain, onRemoved }: {
  /** Absent until the question is kept. */
  id: string | undefined;
  /** Why it couldn't be sent, where it couldn't. */
  unsent: unknown;
  /** What stands beneath a question that Deputy didn't answer. */
  lines: Lines;
  everywhere: boolean;
  open: Open;
  onAgain: () => void;
  onRemoved: () => void;
}) {
  const { locale, m } = useLook();
  const w = frameWords(locale).search;
  const { data: q, isError: unread, refetch } = useQuestion(id);
  const acts = useActsOf(q, onRemoved);
  const none = useNone(onAgain, lines, q?.projectId ?? null, open);
  const where = useWhere(everywhere);
  const unanswered = { sentences: [], language: locale, sources: [], judged: null } as const;
  if (unsent) return <SearchAnswer {...unanswered} none={{ words: whyRefused(m, unsent) ?? w.unsent, way: { onPress: onAgain, words: m.common.retry } }} />;
  if (!q && unread) return <SearchAnswer {...unanswered} none={{ words: w.unread, way: { onPress: () => void refetch(), words: m.common.retry } }} />;
  if (!q || q.state === 'waiting' || (q.state === 'not_found' && lines === 'looking')) return <SearchAnswer {...unanswered} reading={w.reading} />;
  const why = none(q);
  if (why?.over) return <SearchAnswer {...unanswered} none={why} />;
  const answered = q.answer?.outcome === 'answer' ? sourcesOf(q.answer.sentences) : { sentences: [], sources: [] };
  return (
    <SearchAnswer
      none={why}
      sentences={answered.sentences}
      language={q.language}
      sources={answered.sources.map(({ source, quote, href }) => ({ quote, ...where(source), open: open(source.kind === 'org_lesson' || source.kind === 'library' ? null : source.projectId, href) }))}
      {...acts}
    />
  );
}

/** What can be done with a question that only lines were found for, after them. */
export function AfterLines({ id, onRemoved }: { id: string | undefined; onRemoved: () => void }) {
  return <AnswerActs {...useActsOf(useQuestion(id).data, onRemoved)} />;
}

/** What stands at an answer's foot: how many records it rests on, and what was kept of it where some was dropped; and where a question got none, what an answer comes from. */
export function useAnswerFoot(q: Question | undefined): string | undefined {
  const { locale } = useLook();
  if (q?.answer?.outcome !== 'answer') return q?.answer ? frameWords(locale).search.only[q.scope === 'project' ? 'here' : 'everywhere'] : undefined;
  const { sentences, kept, dropped } = q.answer;
  const { records } = sourcesOf(sentences);
  return [pluralise(locale, frameWords(locale).search.sources, records), askKeptDropped(locale, kept, dropped)].filter(Boolean).join(' ');
}
