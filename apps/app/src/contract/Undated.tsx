/**
 * The promises nothing dates yet, by what would date them (docs/ui/pages/roles.md section 17): some have a day in their own
 * words, which one press keeps; some wait for something else; some have no day in the words; and some hold always.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { contractPageWords, gaveWaySaid, interpolate, isolate, pluralise, promiseWaits, slipDay, useAllWords, type Locale } from '@almodeer/i18n';
import { Act, Acts, Col, Cols, DatedRow, Done, Field, Go, ListPanel, Loading, NotSaved, Panel, Quote, Rows, Second, Target, useLook, usePage, useTell, Words, type ListPanelProps } from '../kit';
import { useStacked } from '../kit/parts/Rows';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import type { CalendarRowView } from '../living/data';
import { useSession } from '../state/session';
import { Clause, clauseSource } from './clauses';
import { rowKey } from './Dates';
import { Pairs } from './Pairs';
import { quotedIn } from './quoted';
import { useRefusal } from './RulePanel';
import { useRefreshContract, type FactClauses, type UndatedPromise } from './useContract';

/** A row's own button: over the row's press, and beside the name its room for a finger doesn't push the row apart. */
function Way({ children }: { children: ReactNode }) {
  return <View style={{ zIndex: 2, marginVertical: useStacked() ? 0 : -12 }}>{children}</View>;
}

/** Where a name starts in a phone's dated row: after its column of dates. */
const UNDER_NAME = { en: 84, ar: 100 };

/** Beside the drawing's page only so many of a kind stand; the list has them all. */
const SHOWN = 6;

/** What is known of a promise beside the contract's words: the day it was kept, or that its date gave way to the contract's other one. */
const known = (at: { locale: Locale; today: string }, p: UndatedPromise): string | null =>
  p.doneOn ? interpolate(contractPageWords(at.locale).undated.done, { date: slipDay(at, p.doneOn) }) : p.gaveWayTo ? gaveWaySaid(at.locale, at.today, p.gaveWayTo) : null;

type Kept = Record<string, { ruleId: string; version: number; promise: UndatedPromise }>;

export interface Undating {
  promises: readonly UndatedPromise[];
  kept: Kept;
  use: (which: readonly UndatedPromise[]) => void;
  undo: (id: string) => void;
  saving: boolean;
  error: unknown;
}

/** Dates promises by the day their own words give, and keeps each in its place while the page is open. */
export function useUndated(undated: readonly UndatedPromise[]): Undating {
  const client = useTRPCClient();
  const refresh = useRefreshContract();
  const { project } = useSession();
  const { locale, m } = useLook();
  const tell = useTell();
  const [kept, setKept] = useState<Kept>({});
  const save = useMutation({
    mutationFn: async (which: readonly UndatedPromise[]) => {
      for (const promise of which) {
        if (!promise.rule) continue;
        const { id, version } = await client.dates.save.mutate({ projectId: project!.id, rule: promise.rule });
        setKept((was) => ({ ...was, [promise.id]: { ruleId: id, version, promise } }));
      }
    },
    onSuccess: () => tell(contractPageWords(locale).undated.used),
    onSettled: () => refresh(),
  });
  const back = useMutation({
    mutationFn: async (id: string) => {
      const { ruleId, version } = kept[id]!;
      await client.dates.stop.mutate({ id: ruleId, version });
      setKept((was) => Object.fromEntries(Object.entries(was).filter(([key]) => key !== id)));
    },
    onSuccess: () => tell(m.plan.undone),
    onSettled: () => refresh(),
  });
  const gone = Object.values(kept).filter(({ promise }) => !undated.some((u) => u.id === promise.id)).map(({ promise }) => promise);
  // What the last press failed with is over once the other one is pressed.
  const use = (which: readonly UndatedPromise[]) => {
    if (back.isError) back.reset();
    save.mutate(which);
  };
  const undo = (id: string) => {
    if (save.isError) save.reset();
    back.mutate(id);
  };
  return { promises: [...undated, ...gone], kept, use, undo, saving: save.isPending || back.isPending, error: save.error ?? back.error };
}

export function UndatedSection({ of, check, today, rhythm, readOnly, clauses, onOpen, onCheck, onList }: { of: Undating; check: readonly CalendarRowView[]; today: string; rhythm: boolean; readOnly: boolean; clauses: FactClauses; onOpen: (id: string) => void; onCheck: (key: string) => void; onList: () => void }) {
  const { locale, layout } = useLook();
  const apart = usePage().wide ? 40 : 0;
  const w = contractPageWords(locale).undated;
  const refusal = useRefusal();
  const phone = layout === 'phone';
  const stacked = useStacked();
  const [which, setWhich] = useState(false);
  const { promises, kept, saving } = of;
  const by = (kind: UndatedPromise['by']) => promises.filter((p) => p.by === kind);
  const dated = by('words').sort((a, b) => (a.on ?? '').localeCompare(b.on ?? ''));
  const left = dated.filter((p) => !kept[p.id]);
  const open = (id: string) => ({ onPress: () => onOpen(id) });

  const group = (kind: 'waits' | 'bare' | 'always') => {
    const these = by(kind);
    return these.length === 0 ? null : (
      <Kind key={kind} title={w.by[kind]} under={these.length > SHOWN ? <More n={these.length} onPress={onList} /> : null}>
        {these.slice(0, SHOWN).map((p) => (
          <Small key={p.id} name={p.label} end={<Waits p={p} today={today} rhythm={rhythm} owes={kind === 'bare'} />} open={open(p.id)} />
        ))}
      </Kind>
    );
  };

  const all = left.length > 1 && !readOnly ? (
    <View style={{ marginTop: 14 }}>
      <Acts>
        <Second waiting={saving} onPress={() => of.use(left)}>
          {useAllWords(locale, left.length)}
        </Second>
        {phone && !which ? <Act onPress={() => setWhich(true)}>{w.choose}</Act> : null}
      </Acts>
    </View>
  ) : null;
  const words = dated.length ? (
    <Kind title={w.by.words} under={all}>
      {dated.map((p) => {
        const way = kept[p.id] ? (
          <Way>
            <Done words={w.used} undo={() => of.undo(p.id)} landing={`use:${p.id}`} />
          </Way>
        ) : readOnly || (phone && !which && left.length > 1) ? undefined : (
          <Way>
            <Act small onPress={() => of.use([p])} said={`${w.use}: ${p.label}`} landing={`use:${p.id}`}>
              {w.use}
            </Act>
          </Way>
        );
        return (
          <View key={p.id}>
            <DatedRow
              when={{ on: p.on! }}
              today={today}
              name={p.label}
              open={open(p.id)}
              note={
                <>
                  {w.owes[p.owedBy]}
                  {` · ${known({ locale, today }, p) ?? promiseWaits(locale, p, rhythm) ?? isolate(p.said ?? '')}`}
                  <Clause at={clauses(p.id, p.clause)} />
                </>
              }
              end={phone ? undefined : way}
            />
            {/* A phone's row has no room for it at its end. It stands under the name. */}
            {phone && way ? <View style={{ paddingStart: stacked ? 0 : UNDER_NAME[locale], paddingBottom: 12 }}>{way}</View> : null}
          </View>
        );
      })}
    </Kind>
  ) : null;

  const again = check.length ? (
    <Kind title={w.by.check}>
      {check.map((row) => (
        <Small key={rowKey(row)} name={row.label} end={row.linkState === 'changed' ? w.changed : w.unsettled} open={{ onPress: () => onCheck(rowKey(row)) }} />
      ))}
    </Kind>
  ) : null;

  const failed = of.error ? <NotSaved error={of.error} why={refusal(of.error)} /> : null;
  if (phone) {
    // A phone shows what one press settles; the rest is one press away.
    return (
      <View style={{ gap: 26 }}>
        {again}
        {words ?? group('waits') ?? group('bare')}
        {failed}
        {promises.length > (words ? dated.length : 0) ? (
          <Acts>
            <Act onPress={onList}>{pluralise(locale, w.seeAll, promises.length)}</Act>
          </Acts>
        ) : null}
      </View>
    );
  }
  const lead = (
    <View style={{ gap: 26 }}>
      {again}
      {words}
      {failed}
      {group('bare')}
    </View>
  );
  if (by('waits').length + by('always').length === 0) return lead;
  return words || again || by('bare').length ? (
    <Cols apart={28}>
      <Col of={6}>{lead}</Col>
      <Col of={6}>
        <View style={{ gap: 26, paddingStart: apart }}>
          {group('waits')}
          {group('always')}
        </View>
      </Col>
    </Cols>
  ) : (
    <Cols apart={28}>
      <Col of={6}>{group('waits')}</Col>
      <Col of={6}>
        <View style={{ paddingStart: apart }}>{group('always')}</View>
      </Col>
    </Cols>
  );
}

function Kind({ title, under, children }: { title: string; under?: ReactNode; children: ReactNode }) {
  return (
    <View>
      <Words as="note" weight="600" heading={3}>
        {title}
      </Words>
      <Rows label={title}>{children}</Rows>
      {under}
    </View>
  );
}

function More({ n, onPress }: { n: number; onPress: () => void }) {
  const { locale } = useLook();
  return (
    <Act small onPress={onPress}>
      {pluralise(locale, contractPageWords(locale).undated.seeAll, n)}
    </Act>
  );
}

/** The day it was kept, or what it waits for: in the reader's words where code has some, else in the contract's. */
function Waits({ p, today, rhythm, owes = false }: { p: UndatedPromise; today: string; rhythm: boolean; owes?: boolean }) {
  const { locale } = useLook();
  const align = useStacked() ? 'start' : 'end';
  const w = contractPageWords(locale).undated;
  const said = known({ locale, today }, p) ?? (owes ? w.owes[p.owedBy] : promiseWaits(locale, p, rhythm));
  return said ? (
    <Words as="note" tone="mute" align={align}>
      {said}
    </Words>
  ) : (
    <Words as="note" tone="mute" align={align}>
      {isolate(p.said ?? '')}
    </Words>
  );
}

/** A quiet row: a name, and one thing said of it at its end. The whole of it opens the promise. */
function Small({ name, end, open }: { name: string; end: ReactNode; open: { onPress: () => void } }) {
  const { layout } = useLook();
  const stacked = useStacked();
  return (
    <Target to={open} style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'baseline', columnGap: 16, paddingVertical: layout === 'desktop' ? 7 : 12 }}>
      {({ hovered }) => (
        <>
          <View style={stacked ? null : { flex: 1, minWidth: 0 }}>
            <Words as="note" weight="500" record style={hovered ? { textDecorationLine: 'underline' } : undefined}>
              {name}
            </Words>
          </View>
          <View style={stacked ? null : { maxWidth: '46%', flexShrink: 0 }}>
            {typeof end === 'string' ? (
              <Words as="note" tone="mute" align={stacked ? 'start' : 'end'}>
                {end}
              </Words>
            ) : (
              end
            )}
          </View>
        </>
      )}
    </Target>
  );
}

/** Every promise with no date, by kind. */
export function UndatedList({ promises, rhythm, today, onOpen, onClose }: { promises: readonly UndatedPromise[]; rhythm: boolean; today: string; onOpen: (id: string) => void; onClose: () => void }) {
  const { locale } = useLook();
  const w = contractPageWords(locale).undated;
  const groups: ListPanelProps['groups'] = (['words', 'waits', 'bare', 'always'] as const)
    .map((kind) => ({
      id: kind,
      title: w.by[kind],
      items: promises
        .filter((p) => p.by === kind)
        .map((p) => ({ id: p.id, name: p.label, note: [w.owes[p.owedBy], known({ locale, today }, p) ?? (kind === 'bare' ? null : (promiseWaits(locale, p, rhythm) ?? (p.said && isolate(p.said))))].filter(Boolean).join(' · '), ...(p.on ? { end: <DayEnd on={p.on} today={today} /> } : {}), open: { onPress: () => onOpen(p.id) } })),
    }))
    .filter((group) => group.items.length);
  return <ListPanel open title={w.list} groups={groups} onClose={onClose} />;
}

function DayEnd({ on, today }: { on: string; today: string }) {
  const { locale } = useLook();
  return (
    <Words as="note" weight="600" align="end" piece>
      {slipDay({ locale, today }, on, true)}
    </Words>
  );
}

/** One promise: the clause it stands in, what would date it, and the ways to date it or to leave it out. */
export function PromisePanel({ promise, today, rhythm, readOnly, canKeepOff, clauses, onSetRule, onClose }: { promise: UndatedPromise; today: string; rhythm: boolean; readOnly: boolean; canKeepOff: boolean; clauses: FactClauses; onSetRule: () => void; onClose: (taken?: boolean) => void }) {
  const { m, locale } = useLook();
  const words = contractPageWords(locale);
  const w = words.day;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const refresh = useRefreshContract();
  const refusal = useRefusal();
  const tell = useTell();
  const { project } = useSession();
  const [keeping, setKeeping] = useState(false);
  const [why, setWhy] = useState('');
  const at = clauses(promise.id, promise.clause);
  const document = useQuery(trpc.projects.document.queryOptions({ documentId: at?.documentId ?? '' }, { enabled: !!at }));
  const passage = document.data?.passages.find((p) => p.id === at?.passageId);
  const keepOff = useMutation({
    mutationFn: () => client.dates.keepOff.mutate({ projectId: project!.id, factId: promise.id, note: why.trim() }),
    onSuccess: async () => {
      await refresh();
      tell(m.dates.keptOff);
      onClose();
    },
  });
  const waits = known({ locale, today }, promise) ?? (promise.by === 'bare' ? words.undated.by.bare : promiseWaits(locale, promise, rhythm));
  return (
    <Panel
      open
      onClose={onClose}
      title={promise.label}
      foot={
        readOnly ? undefined : keeping ? (
          <>
            <Acts>
              <Go waiting={keepOff.isPending} notYet={why.trim() ? null : w.reason} onPress={() => keepOff.mutate()}>
                {w.keepOff}
              </Go>
              <Act onPress={() => setKeeping(false)}>{m.common.cancel}</Act>
            </Acts>
            {keepOff.error ? <NotSaved error={keepOff.error} why={refusal(keepOff.error)} /> : null}
          </>
        ) : (
          <Acts>
            <Go onPress={onSetRule}>{m.dates.setRule}</Go>
            {canKeepOff ? <Act onPress={() => setKeeping(true)}>{w.keepOff}</Act> : null}
          </Acts>
        )
      }
    >
      <View style={{ gap: 18 }}>
        {at && passage ? <Quote of={quotedIn(passage.text, at.quote, document.data!.language)} source={clauseSource(locale, at) ?? undefined} /> : at ? <Loading blocks={[{ kind: 'rows', count: 2 }]} /> : null}
        <Pairs of={[{ label: w.owes, value: m.dates.rule.sides[promise.owedBy] }]} />
        {waits ? <Words tone="mute">{waits}</Words> : null}
        {keeping ? (
          <View style={{ gap: 10 }}>
            <Words>{w.keepOffHint}</Words>
            <Field label={w.reason} kind="lines" value={why} onChange={(text) => setWhy(text.slice(0, 500))} focused />
          </View>
        ) : null}
      </View>
    </Panel>
  );
}
