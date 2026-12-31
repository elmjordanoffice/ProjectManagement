/**
 * "Add sprints until {date}" on a project in Sprints, for the managers and the team lead (docs/delivery-and-agile.md
 * section 7.1): until which day, what that adds, and the one action.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { formatDate, interpolate, pluralise, sprintName, type Locale, type Messages } from '@almodeer/i18n';
import { DayField, Go, NotSaved, Panel } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { sprintsErrorText, useRefreshSprints } from '../sprints/data';
import { useSession } from '../state/session';
import { day, parseDay } from './format';
import { useSaid } from './said';

export function AddSprintsSheet({ weeks, onClose }: { weeks: number; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = m.agilePlan.addSprints;
  const client = useTRPCClient();
  const trpc = useTRPC();
  const say = useSaid();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const [text, setText] = useState('');
  const until = text.trim() ? parseDay(text) : null;
  // Which sprint comes next and when it starts, and what the button would add before it is pressed: how many, and where the first and last fall.
  const preview = useQuery(trpc.sprints.addPreview.queryOptions({ projectId, until }, { enabled: !!project, placeholderData: keepPreviousData }));
  const next = preview.data?.next;
  const adds = until && !preview.isPlaceholderData ? preview.data?.sprints : undefined;
  const none = adds?.length === 0;
  const add = useMutation({
    mutationFn: (date: string) => client.sprints.addUntil.mutate({ projectId, until: date }),
    meta: { saysWhy: true },
    onSuccess: async (r) => {
      await refresh();
      if (!r.added) return;
      say.success(pluralise(locale, w.added, r.added));
      onClose();
    },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {add.error ? <NotSaved error={add.error} why={sprintsErrorText({ m }, add.error)} /> : null}
          <Go wide waiting={add.isPending} notYet={until ? (none ? interpolate(w.noneFits, { date: day(locale, until) }) : null) : text.trim() ? m.dates.rule.errors.anchorDate : w.dayFirst} onPress={() => until && add.mutate(until)}>
            {adds?.length ? pluralise(locale, w.go, adds.length) : w.title}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }} testID="add-sprints">
        {next ? <Words>{nextLine(locale, m, next, weeks)}</Words> : null}
        <DayField label={w.until} value={text} onChange={setText} help={w.whole} />
        {until && adds ? (
          <View role="status" testID="add-sprints-preview">
            <Words weight="600">{previewLine(locale, w, adds, until)}</Words>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

/** "Sprint 1 starts on Sunday, 14 March 2027. Each takes 2 weeks, one after the other." */
export function nextLine(locale: Locale, m: Messages, next: { number: number; startsOn: string }, weeks: number): string {
  return interpolate(m.agilePlan.addSprints.help, { sprint: sprintName(locale, next.number), date: formatDate(locale, next.startsOn, 'full'), weeks: pluralise(locale, m.agile.phrases.weeks, weeks) });
}

/**
 * "Adds 8 sprints: Sprint 1, 14 Mar – 25 Mar, to Sprint 8, 13 Jun – 24 Jun 2027": how many sprints the
 * button adds and where the first and last fall, the year written once at the end unless they cross one.
 */
export function previewLine(
  locale: Locale,
  w: { preview: Parameters<typeof pluralise>[1]; dates: string; noneFits: string },
  sprints: readonly { number: number; startsOn: string; endsOn: string }[],
  until: string,
): string {
  const first = sprints[0];
  const last = sprints.at(-1);
  if (!first || !last) return interpolate(w.noneFits, { date: day(locale, until) });
  const sameYear = first.startsOn.slice(0, 4) === last.endsOn.slice(0, 4);
  // Each date and sprint name is kept whole on its line, so a day is never torn from its month.
  const whole = (text: string) => text.replace(/ /g, '\u00a0');
  const span = (s: { startsOn: string; endsOn: string }, withYear: boolean) =>
    interpolate(w.dates, {
      start: whole(day(locale, s.startsOn, s.startsOn.slice(0, 4) === s.endsOn.slice(0, 4) ? 'short' : 'medium')),
      end: whole(day(locale, s.endsOn, withYear ? 'medium' : 'short')),
    });
  return pluralise(locale, w.preview, sprints.length, {
    first: whole(sprintName(locale, first.number)),
    firstDates: span(first, sprints.length === 1 || !sameYear),
    last: whole(sprintName(locale, last.number)),
    lastDates: span(last, true),
  });
}
