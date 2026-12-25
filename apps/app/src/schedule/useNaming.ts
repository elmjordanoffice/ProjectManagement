import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ScheduleWords } from '@almodeer/i18n';
import { useTell } from '../kit/parts';
import { useLook } from '../kit/look';
import { faultOf, saveErrorText } from '../lib/readErrorText';
import type { PlanActions } from '../plan/actions';
import type { PlanSnapshot } from '../plan/data';
import { useTypedLines } from '../sprints/useTypedLines';
import { bornOn, nextAfter, type Naming } from './newRow';

const MILESTONE = 'milestone';

/** Adding to the plan by name: a row opens where the new piece will stand, Enter adds it, and the row goes on under it for the next. */
export function useNaming({ snapshot, actions, w, onAdded, onStop }: { snapshot: PlanSnapshot; actions: PlanActions; w: ScheduleWords; onAdded: (id: string) => void; onStop: () => void }) {
  const { m } = useLook();
  const tell = useTell();
  const [naming, setNaming] = useState<Naming | null>(null);
  const plan = useMemo<ReadonlySet<string>>(() => new Set(snapshot.tasks.map((task) => task.id)), [snapshot.tasks]);
  const own = useRef<{ added: string[]; drawn: Set<string>; plan: ReadonlySet<string>; after: string | null }>({ added: [], drawn: new Set(), plan, after: null });
  useEffect(() => {
    const now = own.current;
    now.plan = plan;
    for (const id of now.added) if (plan.has(id)) now.drawn.add(id);
  }, [plan]);
  const start = useCallback((milestone: boolean, after: string | null) => {
    const now = own.current;
    Object.assign(now, { added: [], drawn: new Set(), after });
    setNaming((was) => ({ after, milestone, held: now.plan, fresh: true, nth: (was?.nth ?? 0) + 1 }));
  }, []);
  const lines = useTypedLines(
    'schedule',
    async (line, as) => {
      const now = own.current;
      let why: unknown;
      const id = await actions.addTask({ name: line, afterTaskId: nextAfter(now.added, now.drawn, now.plan, now.after), milestone: as === MILESTONE, ...(snapshot.projectStart < snapshot.today ? { start: bornOn(snapshot) } : {}) }, (error) => (why = error));
      if (!id) throw why;
      now.added.push(id);
      onAdded(id);
      tell(w.named(as === MILESTONE ? w.adding.addedMilestone : w.adding.added, line));
    },
    // With no answer, whether it was added isn't known. Any other reason is said as with every change of the plan.
    (error) => (faultOf(error) === 'unreachable' ? saveErrorText({ m }, error) : w.adding.notAdded),
  );
  return {
    naming,
    start,
    stop: () => {
      setNaming(null);
      onStop();
    },
    lines,
    put: (name: string) => {
      setNaming((was) => was && { ...was, fresh: false });
      lines.put(name, naming?.milestone ? MILESTONE : null);
    },
  };
}
