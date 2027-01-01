/**
 * What if… as one page with three addresses: the first change kept, one of them or a new one (`/plan/what-if/<id>`,
 * `/plan/what-if/new`), and several side by side (`/plan/what-if/compare`). It holds what is kept, what was tried and
 * isn't kept yet, which one is open, and what is done with it. Nothing here changes the plan but `move` and `undo`.
 */
import { startTransition, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { APPLIES_TO_SCHEDULE, calendarDaysBetween, changeDates, WHAT_IF_LIMITS, workOutPlanAsIs, workOutScenario, type ChangeDates, type WhatIfBase, type WhatIfChange, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import { madeWords, whatIfPageWords, type WhatIfPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { useLanding, useTell } from '../kit/parts';
import { useLooked } from '../lib/looked';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlanActions } from '../plan/actions';
import { useGoOn, type GoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { nameOf, newChange } from './changes';
import { useRefreshWhatIf, useServerResult, useWhatIfDates, useWhatIfPlan, whatIfErrorText, type KeptChange, type MovedChange, type WhatIfDates } from './data';
import { planHas, presetFrom, type PresetParams } from './preset';
import { keepTries, nextKey, sameChanges, useTries, withDraft, withEdit, withHand, withMoved, withoutDraft, withRest, withSent, type Draft } from './store';
import { changeRequestText, refusal } from './words';

const HOME = '/plan/what-if';
const REMEMBERED = 60;

/** One change as the page shows it, wherever it stands. */
export interface Option {
  /** Its place in the list, and in its address. */
  key: string;
  /** Its record, once it is kept. */
  id: string | null;
  name: string;
  state: 'kept' | 'edited' | 'fresh' | 'moved';
  changes: WhatIfChange[];
  dates: ChangeDates | null;
  kept: KeptChange | null;
  record: MovedChange | null;
  draft: Draft | null;
}

export type View = 'one' | 'side';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The key a new change has in its address: its number, or what the page it was tried from says of it. */
const keyOf = (params: PresetParams & { try?: string }): string => params.try ?? [params.change, params.task, params.entry, params.on, params.rehearsal, params.name].map((v) => v ?? '').join('|');

export function useWhatIf(dates: WhatIfDates, plan: WhatIfPlan, view: View) {
  const { locale, m } = useLook();
  const router = useRouter();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const actions = usePlanActions();
  const refresh = useRefreshWhatIf();
  const land = useLanding();
  const tell = useTell();
  const { project } = useSession();
  const projectId = project!.id;
  const tries = useTries(projectId);
  const { scenario, ids, ...params } = useLocalSearchParams<{ scenario?: string; ids?: string; try?: string } & Record<Exclude<keyof PresetParams, 'try'>, string | undefined>>();
  const w = useMemo(() => whatIfPageWords(locale, dates.today), [locale, dates.today]);

  /* ---- what there is ---- */

  const asIs = useMemo(() => workOutPlanAsIs(plan), [plan]);
  /** A change worked out here, remembered: the hand passes the same places many times. Its chances only where they are shown. */
  const locally = useMemo(() => {
    const made = new Map<string, WhatIfResult>();
    return (changes: readonly WhatIfChange[], chances = false): WhatIfResult => {
      const key = JSON.stringify([chances, changes]);
      const known = made.get(key);
      if (known) return known;
      const result = workOutScenario(plan, changes, 'plan', asIs, { chances });
      if (made.size >= REMEMBERED) made.delete(made.keys().next().value!);
      made.set(key, result);
      return result;
    };
  }, [plan, asIs]);

  const arriving = scenario === 'new' ? keyOf(params) : null;
  // Two new changes have one address between them, so what the page stands on is which of them it shows.
  const atPress = useGoOn(arriving ?? '');
  const preset = useMemo(() => (arriving === null ? null : presetFrom(params, plan)), [arriving, plan]);
  const drafts = useMemo<readonly Draft[]>(() => {
    if (arriving === null || !preset?.changes.length || tries.drafts.some(({ key }) => key === arriving)) return tries.drafts;
    return [...tries.drafts, { key: arriving, changes: preset.changes, name: preset.name || null, rehearsal: preset.rehearsal }];
  }, [tries.drafts, arriving, preset]);

  /** What a hand is moving, as far as the page has come with it. It is kept once the hand rests. */
  const [hand, setHand] = useState<{ key: string; changes: WhatIfChange[] } | null>(null);
  const worked = useMemo<Option[]>(() => {
    const kept = dates.kept.map((k): Option => {
      const edit = hand?.key === k.id ? { changes: hand.changes, version: k.version } : tries.edits[k.id];
      const edited = !!edit && edit.version === k.version && !sameChanges(edit.changes, k.changes);
      const changes = edited ? edit.changes : k.changes;
      return { key: k.id, id: k.id, name: k.name, state: edited ? 'edited' : 'kept', changes, dates: edited ? changeDates(plan, changes, locally(changes)) : k.dates, kept: k, record: null, draft: null };
    });
    const fresh = drafts.map((d): Option => {
      const changes = hand?.key === d.key ? hand.changes : d.changes;
      return { key: d.key, id: null, name: d.name ?? nameOf(locale, w, changes, plan), state: 'fresh', changes, dates: changeDates(plan, changes, locally(changes)), kept: null, record: null, draft: d };
    });
    const moved = dates.applied.map((r): Option => ({ key: r.id, id: r.id, name: r.name, state: 'moved', changes: r.changes, dates: null, kept: null, record: r, draft: null }));
    return [...kept, ...fresh, ...moved];
  }, [dates, tries.edits, drafts, hand, plan, locally, locale, w]);

  const open = view === 'side' ? null : scenario === undefined ? (worked[0] ?? null) : arriving !== null ? (worked.find((o) => o.state === 'fresh' && o.key === arriving) ?? null) : (worked.find((o) => o.id === scenario) ?? null);
  // One that is kept is looked for in what is kept, and what a new one is about in the plan.
  const [inKept, inPlan] = [useWhatIfDates(), useWhatIfPlan()];
  const reading = arriving === null ? inKept : inPlan;
  const looked = useLooked(view === 'one' ? (arriving ?? scenario ?? null) : null, !!open || (arriving !== null && planHas(params, plan)), reading);

  /* ---- which forecast ---- */

  const base: WhatIfBase = tries.base ?? preset?.base ?? open?.kept?.base ?? 'plan';
  const setBase = (next: WhatIfBase) => keepTries(projectId, (was) => ({ ...was, base: next }));

  /* ---- the answer ---- */

  // All that is said of a change is said of one answer: the days it gives here and now, and the server's for the very same changes once they rest.
  const live = open && open.state !== 'moved' ? open : null;
  const changes = useMemo(() => live?.changes ?? [], [live]);
  const local = useMemo(() => locally(changes, base === 'pace'), [locally, changes, base]);
  const server = useServerResult(changes, !!live);
  const record = useWhatIfPlan(open?.state === 'moved' ? open.id : null, open?.state === 'moved');
  const frozen = open?.state === 'moved' ? (record.data?.applied ?? null) : null;
  const result: WhatIfResult | null = !open ? null : live ? (server.fresh ?? local) : (frozen?.result ?? null);
  const settled = open?.state === 'moved' ? !record.isPending : !!server.fresh || server.failed;
  const answer = useMemo(() => (result ? changeDates(plan, open?.changes ?? [], result) : null), [plan, open?.changes, result]);
  const chosen = useMemo(() => (live && answer ? { ...live, dates: answer } : open), [live, answer, open]);
  const options = useMemo(() => worked.map((o) => (o === open && chosen ? chosen : o)), [worked, open, chosen]);

  /* ---- going about ---- */

  const hrefOf = (option: Pick<Option, 'id' | 'key'>): Href => (option.id ? `${HOME}/${option.id}` : `${HOME}/new?try=${encodeURIComponent(option.key)}`) as Href;
  const see = (option: Option) => {
    // A new change that came with an address of its own keeps it here, so it is there when it is looked at again.
    keepArriving();
    router.push(hrefOf(option));
  };
  const keepArriving = () => {
    const now = drafts.find(({ key }) => key === arriving);
    if (now && !tries.drafts.includes(now)) keepTries(projectId, (was) => withDraft(was, now));
  };
  const go = (next: View) => {
    keepArriving();
    router.push((next === 'side' ? `${HOME}/compare` : HOME) as Href);
  };

  /* ---- what is shown side by side ---- */

  const comparable = options.filter((o) => o.state !== 'moved');
  const asked = ids?.split(',').filter(Boolean) ?? [];
  const wanted = asked.map((id) => options.find((o) => o.key === id)).filter((o): o is Option => !!o);
  const shown = (wanted.length ? wanted : comparable).slice(0, WHAT_IF_LIMITS.compared);
  const show = (next: readonly Option[]) => {
    keepArriving();
    router.setParams({ ids: next.map(({ key }) => key).join(',') });
  };

  /* ---- changing it ---- */

  const [problem, setProblem] = useState<{ key: string; words: string } | null>(null);
  /** The hand is on its way: the page answers as it goes, and never holds it up. */
  const follow = (of: Option, next: WhatIfChange[]) => startTransition(() => setHand({ key: of.key, changes: next }));
  const change = (of: Option, next: WhatIfChange[]) => {
    setHand(null);
    setProblem(null);
    keepTries(projectId, (was) =>
      of.kept ? withEdit(was, of.kept.id, sameChanges(next, of.kept.changes) ? null : { changes: next, version: of.kept.version }) : of.draft ? withHand(was, of.draft, next, tries.drafts.includes(of.draft)) : was,
    );
  };
  const begin = (first: WhatIfChange | null, more: Partial<Pick<Draft, 'changes' | 'name'>> = {}) => {
    const key = nextKey(tries);
    const made = more.changes ?? (first ? [first] : []);
    if (!made.length) return;
    keepArriving();
    keepTries(projectId, (was) => withDraft(was, { key, changes: made, name: more.name ?? null, rehearsal: null }));
    router.push(hrefOf({ id: null, key }));
  };
  const letGo = (of: Option) => {
    const next = options.find((o) => o.key !== of.key);
    if (of.draft) keepTries(projectId, (was) => withoutDraft(was, of.key));
    router.replace(next ? hrefOf(next) : (HOME as Href));
  };
  const putBack = (of: Option) => keepTries(projectId, (was) => withEdit(was, of.key, null));

  /* ---- what the server is asked for, one thing at a time ---- */

  const [busy, setBusy] = useState<'keep' | 'move' | 'undo' | 'request' | 'delete' | null>(null);
  /** `of`: whose bar says why it was refused. Whoever says so themselves hears it in `refused`. */
  const asks = async <T,>(what: NonNullable<typeof busy>, of: Option | null, run: () => Promise<T>, refused?: (why: unknown) => void): Promise<T | null> => {
    if (busy) return null;
    setBusy(what);
    if (of) setProblem(null);
    try {
      return await run();
    } catch (error) {
      if (of) setProblem({ key: of.key, words: whatIfErrorText(m, w, error) });
      refused?.(error);
      await refresh();
      return null;
    } finally {
      setBusy(null);
    }
  };
  const write = async (of: Option, name = of.name) => {
    const saved = await client.whatIf.save.mutate({ projectId, id: of.id, version: of.kept?.version ?? of.record?.version ?? null, name, changes: of.changes, base, rehearsalItemId: of.draft?.rehearsal ?? null });
    await refresh();
    return saved;
  };
  /** A new change has a record now, so its address is its own. What was changed while it was saved is still only tried. */
  const settle = (of: Option, saved: { id: string; version: number }, goOn: GoOn) => {
    if (of.draft) goOn(() => router.replace(`${HOME}/${saved.id}` as Href));
    keepTries(projectId, (was) => withSent(was, of, of.changes, saved));
  };
  const keep = (of: Option, name?: string) =>
    asks('keep', of, async () => {
      const goOn = atPress();
      const saved = await write(of, name);
      settle(of, saved, goOn);
      goOn(() => tell(w.bar.kept), w.bar.kept);
      return saved;
    });
  const move = (of: Option) =>
    asks('move', of, async () => {
      const goOn = atPress();
      const tasks = of.dates?.moved.length ?? 0;
      const kept = of.state === 'kept' && of.kept && !of.kept.stale;
      const saved = kept ? { id: of.kept!.id, version: of.kept!.version } : await write(of);
      if (!kept) {
        // It is kept as the server works it out now. Where the plan has changed since the page read it, that is another answer, and it is shown before anything moves.
        const now = (await qc.fetchQuery(trpc.whatIf.dates.queryOptions({ projectId }, { staleTime: 0 }))).kept.find(({ id }) => id === saved.id);
        if (now && !same(now.dates, of.dates)) {
          settle(of, saved, goOn);
          setProblem({ key: saved.id, words: w.fill(w.bar.stale, { date: w.long(dates.today) }) });
          return null;
        }
      }
      const done = await actions.applyScenario(saved.id, saved.version);
      if (!kept) settle(of, saved, goOn);
      if (done?.ok) {
        keepTries(projectId, (was) => withMoved(withRest(was, saved.id), saved.id, { tasks, undo: done.saved.undo }));
        land('what-if-undo');
      } else if (done) setProblem({ key: of.draft ? saved.id : of.key, words: refusal(m.whatIf, locale, done.changed, plan, 'apply') });
      await refresh();
      if (done?.ok && view === 'one') goOn(() => router.replace(`${HOME}/${saved.id}` as Href));
      return done;
    });
  /** Every task back as it was; the change is then tried again, on the plan as it now is. */
  const undo = (of: Option) =>
    asks('undo', of, async () => {
      const back = await client.whatIf.undo.mutate({ projectId, id: of.id! });
      if (!back.ok) {
        setProblem({ key: of.key, words: refusal(m.whatIf, locale, back.changed, plan, 'undo') });
        await refresh();
        return;
      }
      keepTries(projectId, (was) => withMoved(was, of.id!, null));
      const { scenario: now } = await client.whatIf.get.query({ projectId, id: of.id });
      if (now) await client.whatIf.save.mutate({ projectId, id: now.id, version: now.version, name: now.name, changes: now.changes, base: now.base, rehearsalItemId: null });
      land('what-if-move');
      await refresh();
      tell(w.bar.undone);
    });
  const rename = (of: Option, name: string, refused: (why: unknown) => void) => {
    if (of.draft) {
      keepTries(projectId, (was) => withDraft(was, { ...of.draft!, name }));
      return Promise.resolve(true);
    }
    // The name alone: what was changed since and isn't kept stays that way.
    return asks('keep', null, () => write({ ...of, changes: of.kept!.changes }, name), refused).then((saved) => {
      if (saved) keepTries(projectId, (was) => withSent(was, of, of.kept!.changes, saved));
      return !!saved;
    });
  };
  const duplicate = (of: Option) => begin(null, { changes: of.changes, name: w.fill(w.menu.copy, { name: of.name }).slice(0, WHAT_IF_LIMITS.nameLength) });
  const remove = (of: Option) =>
    asks('delete', of, async () => {
      const goOn = atPress();
      await client.whatIf.remove.mutate({ projectId, id: of.id! });
      keepTries(projectId, (was) => withMoved(withEdit(was, of.key, null), of.key, null));
      goOn(() => {
        if (chosen?.key === of.key) router.replace(HOME as Href);
        tell(m.whatIf.list.removed);
      }, m.whatIf.list.removed);
      await refresh();
    });
  const request = (of: Option) =>
    asks('request', of, async () => {
      const goOn = atPress();
      const made = await client.changes.record.mutate({ projectId, request: changeRequestText(m.whatIf, locale, of.name, of.changes, plan, locally(of.changes), dates.today), receivedOn: dates.today, fromPersonId: null, origin: 'our_side', language: locale });
      goOn(() => router.push(`/plan/scope/changes/${made.id}` as Href), madeWords(locale).request);
    });

  return {
    w,
    dates,
    plan,
    view,
    go,
    options,
    chosen,
    /** How the one that its address names is looked for, in what is kept or, for a new one, in the plan it is about. */
    looked,
    arriving: arriving !== null,
    reading,
    see,
    hrefOf,
    base,
    setBase,
    /** Works a change out here. */
    locally,
    /** The answer to the changes as they are shown, wherever on the page it is said. */
    result,
    answer,
    settled,
    failed: !!live && server.failed,
    frozen,
    recordPending: record.isPending,
    follow,
    change,
    begin,
    letGo,
    putBack,
    keep,
    move,
    undo,
    rename,
    duplicate,
    remove,
    request,
    busy,
    problem: problem && (problem.key === chosen?.key || view === 'side') ? problem.words : null,
    moved: tries.moved,
    comparable,
    shown,
    show,
    /** How many are kept and not in the plan, against the most that can be. */
    full: dates.kept.length >= dates.limit,
    /** Kept longest, and still not in the plan. */
    oldest: options.find((o) => o.kept) ?? null,
    fresh: (kind: WhatIfChange['kind']) => newChange(kind, plan),
  };
}

export type WhatIf = ReturnType<typeof useWhatIf>;

/** What putting an option in the plan would do, for the words on its button. */
export function doesWhat(option: Pick<Option, 'changes'>): { applies: boolean; scope: boolean; cost: boolean } {
  return {
    applies: option.changes.some((c) => APPLIES_TO_SCHEDULE.has(c.kind)),
    scope: option.changes.some((c) => c.kind === 'defer'),
    cost: option.changes.some((c) => c.kind === 'cost'),
  };
}

/** The end date a change gives on one of the two forecasts, and the plan's own. */
export const endOn = (dates: Pick<ChangeDates, 'key'>, base: WhatIfBase): { now: string | null; was: string | null } => {
  const at = base === 'pace' ? 'likely' : 'earliest';
  return { now: dates.key.dates[at], was: dates.key.asIs[at] };
};

/** What a change does to the end date, in words: "26 days sooner". */
export function gainOf(w: WhatIfPageWords, dates: Pick<ChangeDates, 'key'>, base: WhatIfBase): string {
  const { now, was } = endOn(dates, base);
  return now && was ? w.gain(calendarDaysBetween(was, now), dates.key.name) : w.list.noPace;
}
