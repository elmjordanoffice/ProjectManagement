/**
 * Deputy's answer to one question, in the search sheet (docs/knowledge-and-archive.md sections 18.1,
 * 18.4 and 18.5): on a lightly tinted panel under Deputy's mark, so it never reads as a record, each
 * sentence, then the words it rests on, each quote in a quiet block with its source chip (folded under
 * its sentence on a phone, opened with one tap); how many sources the quotes come from, "Kept 1,
 * dropped 1" when code dropped a sentence, and "Helpful" and "Something is wrong". Nothing found, the
 * refusals and no answer this time are worded by code, so they stand under neither Deputy's mark nor its
 * wash, and nobody is asked whether they helped. An answer the hand-written fixtures gave says so, quietly; one Deputy gave never does.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { askKeptDropped, interpolate, isolate, pluralise, termName } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { readErrorText, saveErrorText } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DeputyStone, Icon, Press, Spinner, Text, domProps, useToast, type IconComponent } from '../ui';
import { BooksIcon, CaretDownIcon, CaretUpIcon, FileTextIcon, FlagIcon, ArrowsClockwiseIcon, EnvelopeSimpleIcon, InfoIcon, ListChecksIcon, ThumbsDownIcon, ThumbsUpIcon, TrashIcon } from '../ui/icons';
import { day } from '../plan/format';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import type { RegisterKind } from '@almodeer/domain';

type Question = AppRouterOutputs['ask']['question'];
type Source = NonNullable<Question['answer']>['sentences'][number]['quotes'][number]['source'];

/** Where a source chip goes, and in which project. */
export interface SourceTarget {
  projectId: string | null;
  href: string;
}

export function sourceTarget(source: Source, quote: string): SourceTarget {
  const at = (href: string) => ({ projectId: source.projectId, href });
  switch (source.kind) {
    case 'passage':
      // The passage opens with the quoted words marked.
      return at(`/plan/documents/${source.refId}?passage=${source.id}&quote=${encodeURIComponent(quote)}`);
    case 'entry':
      return at(registerHref(ENTRY_PLACE[(source.sub ?? 'lesson') as RegisterKind], source.id));
    case 'decision':
      return at(`/plan/decisions/${source.id}`);
    case 'change_request':
      return at(`/plan/scope/changes/${source.id}`);
    case 'outgoing':
      // A report opens in Report → Reports; a closure pack under Closing, its own page (Phase 5's join).
      return at(source.sub === 'report' ? `/report/reports/${source.id}` : source.sub === 'closure_pack' ? `/report/stages/closure/${source.id}` : `/plan/documents/outgoing/${source.id}`);
    case 'org_lesson':
      return { projectId: null, href: `/knowledge/lessons/${source.id}` };
    case 'library':
      return { projectId: null, href: `/knowledge/library/${source.id}` };
  }
}

/** A light wash of Deputy's orange behind its answer: half the strength of the canvas's own pool, so every colour on it keeps its contrast. */
const DEPUTY_WASH = { light: 'rgba(255,95,26,0.05)', dark: 'rgba(255,95,26,0.09)' } as const;

const SOURCE_ICONS: Record<Source['kind'], IconComponent> = {
  passage: FileTextIcon,
  entry: ListChecksIcon,
  decision: FlagIcon,
  change_request: ArrowsClockwiseIcon,
  outgoing: EnvelopeSimpleIcon,
  org_lesson: ListChecksIcon,
  library: BooksIcon,
};

export function AskAnswer({ id, scope, onOpen, onRemoved }: { id: string; scope: 'project' | 'all'; onOpen: (target: SourceTarget) => void; onRemoved: () => void }) {
  const t = useTheme();
  const m = t.m;
  const trpc = useTRPC();
  const queries = useQueryClient();
  const toast = useToast();
  const question = useQuery(trpc.ask.question.queryOptions({ id }, { refetchInterval: (q) => (q.state.data?.state === 'waiting' ? 1000 : false) }));
  const refresh = () => queries.invalidateQueries({ queryKey: trpc.ask.question.queryKey({ id }) });
  const onError = (error: unknown) => toast.error(saveErrorText(t, error));
  const feedback = useMutation(trpc.ask.feedback.mutationOptions({ onSuccess: refresh, onError }));
  const remove = useMutation(
    trpc.ask.remove.mutationOptions({
      onSuccess: () => {
        void queries.invalidateQueries({ queryKey: trpc.ask.mine.queryKey() });
        onRemoved();
      },
      onError,
    }),
  );
  const q = question.data;
  const unread = !q && question.isError ? readErrorText(t, question.error) : null;
  const waiting = q ? q.state === 'waiting' : !unread;
  const a = q?.answer ?? null;
  // Deputy's own words, or its work on them; everything else here is worded by code.
  const deputys = waiting || a?.outcome === 'answer';
  const phone = t.layout === 'phone';
  // On a phone the quotes are folded under their sentence until opened (section 3.4).
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  // The sources the quotes come from, each counted once: what "From 2 sources you can read" counts.
  const cited = a ? new Set(a.sentences.flatMap((s) => s.quotes.map((x) => `${x.source.kind}:${x.source.id}`))).size : 0;

  const chip = (source: Source) => {
    const what =
      source.kind === 'passage'
        ? source.label
          ? interpolate(m.ask.sourceKinds.passage, { ref: source.label })
          : m.ask.sourceKinds.passageNoRef
        : source.kind === 'entry'
          ? m.memory.entryKinds[(source.sub ?? 'lesson') as RegisterKind]
          : m.ask.sourceKinds[source.kind];
    // In Arabic each part is set apart, so two English names side by side keep their order and a long chip loses its last part to the ellipsis.
    const name = source.kind === 'library' ? termName(t.locale, { kind: source.sub ?? '', title: source.title, fields: { ...source.fields } }) : source.title;
    return [what, name, source.kind !== 'passage' && source.date ? day(t.locale, source.date, 'short') : null, scope === 'all' ? source.projectName : null, source.archived ? m.ask.archived : null]
      .filter((part): part is string => !!part)
      .map((part) => (t.locale === 'ar' ? isolate(part) : part))
      .join(' · ');
  };

  return (
    <View
      role="region"
      aria-label={deputys ? m.ask.answerLabel : m.ask.outcomeLabel}
      {...domProps({ 'aria-live': 'polite', 'aria-busy': waiting || undefined })}
      // Deputy's words on a light wash of its orange, so they never read as a record.
      style={{ gap: space[3], padding: space[4], borderRadius: radius.l - 6, backgroundColor: t.c.surface }}
    >
      {deputys ? (
        <>
          <View aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: radius.l - 6, backgroundColor: DEPUTY_WASH[t.appearance] }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <DeputyStone size={12} />
            <Text variant="footnote" weight="600">
              {m.ask.answerLabel}
            </Text>
          </View>
        </>
      ) : null}
      {waiting ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Spinner />
          <Text variant="body">{m.ask.reading}</Text>
        </View>
      ) : unread || !q ? (
        <Text variant="body">{[unread?.title, unread?.body].filter(Boolean).join('. ')}</Text>
      ) : q.state === 'failed' ? (
        <Text variant="body">{m.ask.failed}</Text>
      ) : !a || a.outcome === 'not_found' ? (
        <Text variant="body" weight="500">
          {m.ask.notFound}
        </Text>
      ) : a.outcome === 'refused' ? (
        <Text variant="body" weight="500">
          {a.refusal === 'outside_records' && a.place === 'forecast'
            ? `${m.ask.refusals.outside_records} ${interpolate(m.ask.where.forecast, { page: `${m.nav.spaces.report} ${t.isRTL ? '←' : '→'} ${m.sponsor.report.pages.health}` })}`
            : m.ask.refusals[a.refusal ?? 'outside_records']}
        </Text>
      ) : (
        <View style={{ gap: space[4] }}>
          {a.sentences.map((s, i) => {
            const folded = phone && !opened.has(i);
            return (
              <View key={i} style={{ gap: space[2] }}>
                <Text variant="body" weight="500" lang={q.language}>
                  {s.text}
                </Text>
                {phone && s.quotes.length > 0 ? (
                  <Press
                    role="button"
                    aria-expanded={!folded}
                    onPress={() => setOpened((o) => (o.has(i) ? new Set([...o].filter((x) => x !== i)) : new Set([...o, i])))}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], alignSelf: 'flex-start', minHeight: 44 }}
                  >
                    <Icon icon={folded ? CaretDownIcon : CaretUpIcon} size={14} color={t.c.link} directional={false} />
                    <Text variant="footnote" tone="link">
                      {pluralise(t.locale, folded ? m.ask.showQuotes : m.ask.hideQuotes, s.quotes.length)}
                    </Text>
                  </Press>
                ) : null}
                {folded
                  ? null
                  : s.quotes.map((x, j) => (
                      <View key={j} style={{ gap: space[1], borderStartWidth: 3, borderStartColor: t.c.line, paddingStart: space[3] }}>
                        {/* The quote's own words in its own direction; the bar beside it marks it as quoted, so no quote marks turn about in Arabic. */}
                        <Text variant="footnote" autoDirection selectable>
                          {x.quote}
                        </Text>
                        <Press
                          role="link"
                          aria-label={interpolate(m.ask.quotedFrom, { source: chip(x.source) })}
                          onPress={() => onOpen(sourceTarget(x.source, x.quote))}
                          // The chip keeps to the panel's width; a long title ends in its ellipsis.
                          style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], alignSelf: 'flex-start', maxWidth: '100%', minHeight: 32 }}
                        >
                          <Icon icon={SOURCE_ICONS[x.source.kind]} size={14} color={t.c.link} directional={false} />
                          <Text variant="caption" tone="link" numberOfLines={1} autoDirection style={{ flexShrink: 1 }}>
                            {chip(x.source)}
                          </Text>
                        </Press>
                      </View>
                    ))}
              </View>
            );
          })}
        </View>
      )}
      {!waiting && q && a ? (
        <View style={{ gap: space[2] }}>
          {a.outcome === 'answer' ? (
            <Text variant="footnote" tone="muted">
              {[pluralise(t.locale, m.ask.fromSources, cited), askKeptDropped(t.locale, a.kept, a.dropped)].filter(Boolean).join(' ')}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
            {a.outcome === 'answer' ? (
              <>
                <Button size="small" variant="secondary" icon={ThumbsUpIcon} label={m.ask.helpful} aria-pressed={q.feedback === 'helpful'} onPress={() => feedback.mutate({ id, event: 'helpful' })} />
                <Button size="small" variant="secondary" icon={ThumbsDownIcon} label={m.ask.wrong} aria-pressed={q.feedback === 'wrong'} onPress={() => feedback.mutate({ id, event: 'wrong' })} />
              </>
            ) : null}
            <Button size="small" variant="quiet" icon={TrashIcon} label={m.ask.removeShort} aria-label={interpolate(m.ask.remove, { question: q.question })} onPress={() => remove.mutate({ id })} />
            {q.feedback && a.outcome === 'answer' ? (
              <Text variant="caption" tone="muted">
                {m.ask.feedbackKept}
              </Text>
            ) : null}
          </View>
          {/* Only an answer the hand-written fixtures gave carries this, in tests and the demo: fixture output is never presented as Deputy's. */}
          {q.handWritten ? (
            <View testID="ask-demo-notice" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[1], paddingTop: space[2], borderTopWidth: 1, borderTopColor: t.c.line }}>
              <Icon icon={InfoIcon} size={14} color={t.c.inkMuted} directional={false} />
              <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>
                {m.ask.handWritten}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
