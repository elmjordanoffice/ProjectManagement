/**
 * "Add sprints until {date}" on a project in Sprints, for the managers and the team lead (docs/delivery-and-agile.md
 * section 7.1): until which day, what that adds, and the one action.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { interpolate, pluralise, sprintName, type Locale } from '@almodeer/i18n';
import { DayField, Go, NotSaved, Panel } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { sprintsErrorText, useRefreshSprints } from '../sprints/data';
import { useSession } from '../state/session';
import { day, parseDay } from './format';
import { useSaid } from './said';
import { nextSprintStart } from './sprintRows';

export function AddSprintsSheet({ weeks, lastEndsOn, today, onClose }: { weeks: number; lastEndsOn: string | null; today: string; weekStart: number; onClose: () => void }) {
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
  // What the button would add, before it is pressed: how many sprints, and where the first and last fall.
  const preview = useQuery(trpc.sprints.addPreview.queryOptions({ projectId, until: until ?? '' }, { enabled: !!project && !!until }));
  const none = preview.data?.sprints.length === 0;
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
          <Go wide waiting={add.isPending} notYet={!until ? w.until : none ? interpolate(w.noneFits, { date: day(locale, until) }) : undefined} onPress={() => until && add.mutate(until)}>
            {until ? interpolate(m.agile.sprint.addSprintsUntil, { date: day(locale, until) }) : w.title}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }} testID="add-sprints">
        <Words>{interpolate(w.help, { weeks: pluralise(locale, m.agile.phrases.weeks, weeks) })}</Words>
        <Words as="note" tone="mute">
          {nextSprintLine(w, lastEndsOn, today, (d) => day(locale, d))}
        </Words>
        <DayField label={w.until} value={text} onChange={setText} />
        {until && preview.data ? (
          <View role="status" testID="add-sprints-preview">
            <Words weight="600">{previewLine(locale, w, preview.data.sprints, until)}</Words>
          </View>
        ) : null}
      </View>
    </Panel>
  );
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

/** Where the sprints to add start: after the last one laid out, or from today (sprints.addUntil). */
export function nextSprintLine(w: { lastEnds: string; lastEnded: string; noneYet: string }, lastEndsOn: string | null, today: string, date: (d: string) => string): string {
  const at = nextSprintStart(lastEndsOn, today);
  if (at === 'first' || !lastEndsOn) return w.noneYet;
  return interpolate(at === 'afterLast' ? w.lastEnds : w.lastEnded, { date: date(lastEndsOn) });
}
