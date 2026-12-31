import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { APPROACH_CHOICES, type ApproachChoice } from '@almodeer/domain';
import {
  approachLine,
  approachName,
  changeText,
  conversionSummary,
  formatDateSpan,
  interpolate,
  isolateName,
  milestonesStayText,
  pluralise,
  settingsPageWords,
  sprintEndedText,
  sprintsAddedText,
  stayInBacklogText,
  type ChangeForWords,
} from '@almodeer/i18n';
import { Answers, Choices, Go, Heading, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Toggle, useLook, Words } from '../kit';
import { useConversion, useRefreshFlow, type ConversionPreview } from '../flow/data';
import { useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useSession } from '../state/session';
import { useRefreshApproach, type ApproachView } from './data';
import { Label } from './Label';
import { whyNot } from './refusals';

export const WEEKS = [1, 2, 3, 4] as const;
export type Weeks = (typeof WEEKS)[number];

/**
 * Another way of working, chosen from those the project can change to, with everything that moves in the plan said before one
 * press moves it. While nothing in the plan would move, the choice alone is kept.
 */
export function ChangePanel({ data, onClose, onDone }: { data: ApproachView; onClose: () => void; onDone: (words: string) => void }) {
  const { locale, m } = useLook();
  const { way: w } = settingsPageWords(locale);
  const { flow, projects } = m;
  const client = useTRPCClient();
  const { project } = useSession();
  const refreshApproach = useRefreshApproach();
  const refreshFlow = useRefreshFlow();
  const { busy, error, save } = useSaving();
  const [to, setTo] = useState<ApproachChoice | null>(null);
  const [phases, setPhases] = useState<readonly string[]>([]);
  const [weeks, setWeeks] = useState<Weeks>(data.setup?.sprintWeeks ?? 2);
  const converts = data.can.convert ? data.conversions : [];
  // The way it runs now is offered only to a project that never chose one.
  const offered = APPROACH_CHOICES.filter((c) => (c === data.choice ? data.can.change && !data.chosen : data.can.change || converts.includes(c)));
  const converting = to !== null && converts.includes(to);
  const read = useConversion(converting ? to : null, [...phases], weeks);
  const preview = converting ? read.data : undefined;
  const chooses = to === 'mixed' && !phases.length;
  const moves = !!preview && !chooses && (preview.rowsChanged > 0 || !data.can.change);
  const asksWeeks = data.choice === 'step_by_step' && (to === 'sprints' || (to === 'mixed' && phases.length > 0));
  const missing = !to ? w.pick : converting && !preview ? (read.error ? w.pick : '…') : chooses && !data.can.change ? flow.convert.phases.none : null;
  const name = to ? approachName(locale, to) : '';
  const change = async () => {
    if (!to) return;
    if (moves) {
      await client.approach.convert.mutate({ projectId: project!.id, to, phases: to === 'mixed' ? [...phases] : undefined, sprintWeeks: asksWeeks ? weeks : undefined, version: preview.projectVersion, mark: preview.mark, language: locale }).finally(refreshFlow);
    } else await client.approach.choose.mutate({ projectId: project!.id, choice: to, version: data.projectVersion, language: locale }).finally(refreshApproach);
    onDone(interpolate(projects.choose.chosen, { approach: name }));
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      sub={w.changeNote}
      foot={
        <>
          {error ? <NotSaved error={error} why={whyNot(m, error, to ?? undefined)} /> : null}
          <Go wide waiting={busy} notYet={missing} onPress={() => save(change)}>
            {!to ? w.change : interpolate(to === data.choice ? w.keep : w.act, { approach: name })}
          </Go>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Choices
          label={w.title}
          whole
          choices={offered.map((c) => ({ id: c, words: approachName(locale, c), note: c === data.choice ? w.now : approachLine(locale, c) }))}
          chosen={to}
          onChoose={(choice) => {
            setTo(choice);
            setPhases([]);
          }}
        />
        {to === 'mixed' && preview ? (
          <View role="group" aria-label={w.phases}>
            <Heading size="name">{w.phases}</Heading>
            <Words as="note" tone="mute" style={{ marginBottom: 8 }}>
              {phases.length || !data.can.change ? flow.convert.phases.help : w.phasesNone}
            </Words>
            {preview.candidates.map((c) => (
              <Toggle key={c.id} label={isolateName(locale, c.name)} on={phases.includes(c.id)} onChange={(on) => setPhases((all) => (on ? [...all, c.id] : all.filter((id) => id !== c.id)))} />
            ))}
          </View>
        ) : null}
        {asksWeeks ? (
          <View>
            <Label>{w.sprint}</Label>
            <Answers label={w.sprint} snug answers={WEEKS.map((n) => ({ id: String(n), words: pluralise(locale, projects.settings.weeks, n) }))} chosen={String(weeks)} onAnswer={(id) => setWeeks(Number(id) as Weeks)} />
          </View>
        ) : null}
        {converting && !preview ? (
          read.error ? (
            <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
          ) : (
            <Loading blocks={[{ kind: 'rows', count: 4 }]} />
          )
        ) : null}
        {moves ? <Preview preview={preview} /> : null}
      </View>
    </Panel>
  );
}

/** The most sprints that are named one by one. */
const FEW = 3;

type Change = ConversionPreview['groups'][number]['changes'][number];

/** An item that was never in a sprint goes under the new phase, wherever the plan listed it. */
const waiting = (c: Change) => c.change === 'task' && c.unscheduled;

/** The rows of one phase, under what happens to them: what several rows share is said once, over their names. */
function Changes({ name, note, of }: { name: string; note?: string; of: readonly Change[] }) {
  const { locale, m } = useLook();
  const { staysDone } = m.flow.convert;
  const shared = new Map<string, Change[]>();
  for (const c of of) {
    const words = changeText(locale, c as ChangeForWords);
    shared.set(words, [...(shared.get(words) ?? []), c]);
  }
  return (
    <View style={{ gap: 6 }}>
      <View>
        <Heading size="name">{name}</Heading>
        {note ? <Words as="note">{note}</Words> : null}
      </View>
      {[...shared].map(([words, rows]) => {
        const once = rows.length > 1;
        return (
          <View key={words}>
            {once ? (
              <Words as="note" tone="mute">
                {words}
              </Words>
            ) : null}
            <Rows label={once ? words : name}>
              {rows.map((c) => (
                <Row key={`${c.change}-${c.id}`} plain name={c.name} note={[once ? null : words, c.done ? staysDone : null].filter(Boolean).join(' · ') || undefined} />
              ))}
            </Rows>
          </View>
        );
      })}
    </View>
  );
}

/** What changes: how many rows, the sprints laid out and what stays, then every row by the phase it is in. */
function Preview({ preview }: { preview: ConversionPreview }) {
  const { locale, m } = useLook();
  const w = m.flow.convert;
  const laid = preview.sprintsAdded;
  // A year of sprints is said by its first day and its last: which of them a phase takes stands with the phase.
  const sprints = laid.length > FEW ? pluralise(locale, settingsPageWords(locale).way.laidOut, laid.length, { dates: formatDateSpan(locale, laid[0]!.startsOn, laid.at(-1)!.endsOn) }) : sprintsAddedText(locale, laid, preview.from === 'flow');
  const around = [sprints, stayInBacklogText(locale, preview.stayInBacklog), milestonesStayText(locale, preview.milestonesStay)];
  const ends = preview.sprintsEnded.map((s) => sprintEndedText(locale, s));
  const said = (lines: readonly (string | null)[]) => lines.filter((line) => line !== null).map((line) => <Words key={line}>{line}</Words>);
  return (
    <View style={{ gap: 20 }} testID="convert-preview">
      <View style={{ gap: 8 }}>
        <View testID="convert-summary">
          <Words weight="600" heading={3}>
            {conversionSummary(locale, preview.rowsChanged)}
          </Words>
        </View>
        {said([...around, ...ends])}
      </View>
      {preview.groups.map((g) => {
        const [waits, others] = [g.changes.filter(waiting), g.changes.filter((c) => !waiting(c))];
        return (
          <Fragment key={g.phaseId ?? 'top'}>
            {others.length ? <Changes name={g.name ? interpolate(w.previewFor, { phase: isolateName(locale, g.name) }) : w.atTheTop} of={others} /> : null}
            {waits.length ? <Changes name={w.unscheduledName} note={w.unscheduled} of={waits} /> : null}
          </Fragment>
        );
      })}
      <View style={{ gap: 8 }}>
        {[interpolate(w.status, { approach: approachName(locale, preview.to) }), w.keeps, w.noUndo].map((line) => (
          <Words key={line} as="note" tone="mute">
            {line}
          </Words>
        ))}
      </View>
    </View>
  );
}
