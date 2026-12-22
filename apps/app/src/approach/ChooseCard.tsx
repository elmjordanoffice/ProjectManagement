/**
 * "Choose how the work will run" (docs/delivery-and-agile.md section 4.4): the card that waits for the
 * project manager on Today and in Project settings while a project made with the choice left for
 * later has none. With Deputy's suggestion it says what Deputy suggests in its two sentences, in the
 * reader's language, each with its clauses as chips that open the passage with the quote marked;
 * with Deputy off, or before
 * the reading is done, it lists the passages code finds by its word list, and suggests nothing. The
 * approaches follow as rows, the suggested one marked, none chosen: the project manager chooses.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { APPROACH_CHOICES, type ApproachChoice } from '@almodeer/domain';
import { approachLine, approachName, interpolate, keptDroppedText, suggestionWords } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { HandWrittenNote } from '../plans/Bits';
import { Passage } from '../screens/reading/Passage';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DeputyStone, Press, Sheet, Tag, Text, useToast } from '../ui';
import { useApproach, useRefreshApproach, type ApproachView } from './data';

/** A passage a chip opens: one a sentence quotes, or one code found by its word list. */
type Shown = Omit<ApproachView['passages'][number], 'words'>;

/** A clause as a chip: it opens the passage, with the quote marked when a sentence cites it. */
function ClauseChip({ passage, onOpen }: { passage: Shown; onOpen: (p: Shown) => void }) {
  const t = useTheme();
  const w = t.m.projects.choose;
  const label = passage.clauseRef ? interpolate(w.clause, { clause: passage.clauseRef }) : interpolate(w.passageUnnumbered, { document: passage.documentTitle });
  const named = passage.clauseRef ? interpolate(w.passage, { clause: passage.clauseRef, document: passage.documentTitle }) : label;
  return (
    <Press
      role="button"
      aria-label={named}
      onPress={() => onOpen(passage)}
      ring="outer"
      style={({ hovered, pressed }) => ({
        minHeight: t.touch ? 44 : 32,
        justifyContent: 'center',
        paddingHorizontal: space[3],
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: t.c.controlLine,
        backgroundColor: pressed ? t.c.fill : hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Text variant="footnote" weight="600" tabular>
        {label}
      </Text>
    </Press>
  );
}

function Chips({ passages, onOpen }: { passages: Shown[]; onOpen: (p: Shown) => void }) {
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      {passages.map((p) => (
        <View key={`${p.passageId}-${p.start}`} role="listitem">
          <ClauseChip passage={p} onOpen={onOpen} />
        </View>
      ))}
    </View>
  );
}

/** What Deputy suggests, or why nothing is: its two sentences with their clauses, or the passages code found. */
function Suggestion({ data, onOpen }: { data: ApproachView; onOpen: (p: Shown) => void }) {
  const t = useTheme();
  const w = t.m.projects.choose;
  const s = data.suggestion;
  const latest = s?.latest ?? null;
  const said = latest?.state === 'suggested' ? suggestionWords(t.locale, { approach: latest.choice, kept: latest.kept, dropped: latest.dropped }) : null;
  return (
    <View style={{ gap: space[3] }}>
      {latest?.state === 'suggested' && said?.head ? (
        <View style={{ gap: space[3] }} testID="approach-suggestion">
          <Text variant="headline">{said.head}</Text>
          {latest.sentences.map((sentence, i) => (
            <View key={i} style={{ gap: space[2] }}>
              <Text variant="body" autoDirection>
                {sentence.texts?.[t.locale] ?? sentence.text}
              </Text>
              <Chips passages={sentence.quotes} onOpen={onOpen} />
            </View>
          ))}
          {said.checks ? (
            <Text variant="footnote" tone="muted">
              {said.checks}
            </Text>
          ) : null}
          {latest.handWritten ? <HandWrittenNote /> : null}
        </View>
      ) : latest?.state === 'nothing_kept' ? (
        <Text variant="body">{`${t.m.projects.suggestion.nothingKept} ${keptDroppedText(t.locale, 0, latest.dropped)}`}</Text>
      ) : s?.pending ? (
        <Text variant="body" tone="muted">
          {w.suggesting}
        </Text>
      ) : latest?.state === 'stopped' ? (
        <Text variant="body" tone="muted">
          {w.stopped}
        </Text>
      ) : null}
      {latest?.state !== 'suggested' ? (
        data.passages.length > 0 ? (
          <View style={{ gap: space[2] }} testID="approach-passages">
            <Text variant="footnote" weight="600">
              {t.m.projects.suggestion.passages}
            </Text>
            <Chips passages={data.passages} onOpen={onOpen} />
          </View>
        ) : !s?.pending && !latest ? (
          <Text variant="body" tone="muted">
            {data.deputy ? w.reading : w.nothing}
          </Text>
        ) : null
      ) : null}
    </View>
  );
}

/** The approaches as rows: each with the line under it, the suggested one marked, and, for the project manager, "Choose". */
function Choices({ data }: { data: ApproachView }) {
  const t = useTheme();
  const w = t.m.projects;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshApproach();
  const suggested = data.suggestion?.latest?.state === 'suggested' ? data.suggestion.latest.choice : null;
  const choose = useMutation({
    mutationFn: (choice: ApproachChoice) =>
      client.approach.choose.mutate({ projectId: project!.id, choice, version: data.projectVersion, language: t.locale }),
    onSuccess: async (_, choice) => {
      await refresh();
      toast.success(interpolate(w.choose.chosen, { approach: approachName(t.locale, choice) }));
    },
    onError: async (e, choice) => {
      await refresh();
      const code = errorCode(e);
      // While the choice waits the project reads as Step by step, so a refusal to convert is about the Schedule's tasks.
      const conversion = choice === 'sprints' || choice === 'flow' ? w.settings.refused.scheduleNeedsConversion : w.settings.refused.conversionNeeded;
      toast.error(code === 'changedElsewhere' ? w.settings.changedElsewhere : code === 'conversionNeeded' ? conversion : code === 'notAllowed' ? w.settings.pmOnly : saveErrorText(t, e));
    },
  });
  return (
    <View role="list" aria-label={w.howTheWorkWillRun} style={{ gap: space[2] }}>
      {APPROACH_CHOICES.map((choice) => {
        const marked = suggested === choice;
        return (
          <View
            key={choice}
            role="listitem"
            style={{
              flexDirection: t.layout === 'phone' ? 'column' : 'row',
              alignItems: t.layout === 'phone' ? 'stretch' : 'center',
              gap: space[3],
              padding: space[3],
              borderRadius: radius.m,
              borderWidth: 1,
              borderColor: marked ? t.c.ink : t.c.cardEdge,
            }}
          >
            <View style={{ flex: t.layout === 'phone' ? undefined : 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
                <Text variant="headline">{approachName(t.locale, choice)}</Text>
                {marked ? <Tag label={w.suggestion.suggested} /> : null}
              </View>
              <Text variant="footnote" tone="muted">
                {approachLine(t.locale, choice)}
              </Text>
            </View>
            {data.can.choose ? (
              <Button
                label={w.suggestion.choose}
                aria-label={interpolate(w.choose.chooseNamed, { approach: approachName(t.locale, choice) })}
                // Today's one main action is its Next step, so the choices are not orange; the suggested one is marked by its edge and its word.
                variant="secondary"
                loading={choose.isPending && choose.variables === choice}
                disabled={choose.isPending}
                onPress={() => choose.mutate(choice)}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** The card itself; it shows only while the project asks for the choice, to the managers, who read the suggestion. */
export function ChooseCard({ bare }: { bare?: boolean }) {
  const t = useTheme();
  const { projectRole } = useSession();
  const approach = useApproach();
  const [open, setOpen] = useState<Shown | null>(null);
  const data = approach.data;
  if (!data || !data.asks || !data.suggestion || !(projectRole === 'manager' || projectRole === 'co_manager')) return null;
  const suggested = data.suggestion.latest?.state === 'suggested';
  const body = (
    <View style={{ gap: space[4] }} testID="choose-approach">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        {suggested ? <DeputyStone size={24} /> : null}
        <Text variant="title2" level={2} style={{ flexShrink: 1 }}>
          {suggestionWords(t.locale, null).title}
        </Text>
      </View>
      <Suggestion data={data} onOpen={setOpen} />
      <Choices data={data} />
      {data.can.choose ? null : (
        <Text variant="footnote" tone="muted">
          {t.m.projects.settings.pmOnly}
        </Text>
      )}
      {open ? (
        <Sheet
          open
          onClose={() => setOpen(null)}
          title={open.clauseRef ? interpolate(t.m.projects.choose.passage, { clause: open.clauseRef, document: open.documentTitle }) : interpolate(t.m.projects.choose.passageUnnumbered, { document: open.documentTitle })}
          width={560}
          detent="medium"
        >
          <Passage citation={open} />
        </Sheet>
      ) : null}
    </View>
  );
  if (bare) return body;
  return <Card padding={t.layout === 'phone' ? space[4] : space[6]}>{body}</Card>;
}
