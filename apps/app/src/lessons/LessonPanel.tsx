import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { DEFAULT_LESSON_SCOPE, type CostKind, type LessonScope } from '@almodeer/domain';
import { currencyName, interpolate, type LessonPageWords } from '@almodeer/i18n';
import { SaidOf, useSaidOf } from '../conversation/SaidOf';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Answers, AwaitedPanel, Facts, Field, Go, NotSaved, Panel, Second, useLook, useTell, Words } from '../kit';
import { useProjectCurrency } from '../knowledge/cost';
import { costFromDraft } from '../knowledge/costDraft';
import { costLines } from '../knowledge/words';
import { useLooked } from '../lib/looked';
import { httpStatus } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useEntries, type Entry } from '../registers/data';
import { Drafted } from '../registers/log/Part';
import { ownersOf } from '../registers/log/pick';
import { OfPeople, WhoPick } from '../registers/log/WhoPick';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { usePeople } from '../screens/hooks';
import { useDid } from '../state/history';
import { asSent, draftOf, type LessonDraft } from './draft';
import { costOf, written } from './read';
import { useOrigins, type LessonActs, type LessonsRead } from './useLessons';

interface Base {
  w: LessonPageWords;
  acts: LessonActs;
  onClose: () => void;
}

const both = (list: readonly string[], ar: boolean) => list.join(ar ? '، ' : ', ');

function Refused({ error, w }: { error: unknown; w: LessonPageWords }) {
  const { m } = useLook();
  if (!error) return null;
  const why = httpStatus(error) === 409 ? w.panel.changed : httpStatus(error) === 400 ? m.contractErrors.invalid : undefined;
  return <NotSaved error={error} why={why} />;
}

function Said({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <Words as="note" tone="mute" heading={3}>
        {label}
      </Words>
      {typeof children === 'string' ? <Words record="whole">{children}</Words> : children}
    </View>
  );
}

/** The lesson itself, as whoever reads it anywhere reads it: what happened, what was learned, what to do next time, and what it cost. */
function Told({ e }: { e: Entry }) {
  const { locale, m } = useLook();
  const f = m.registerPages.fields;
  const cost = costLines(locale, costOf(e));
  return (
    <View style={{ gap: 18 }}>
      {(['whatHappened', 'learned', 'nextTime'] as const).map((k) => (written(e, k) ? <Said key={k} label={f[k]}>{written(e, k)}</Said> : null))}
      {cost ? (
        <Said label={m.knowledge.costOrSaving.over[cost.kind]}>
          <Words weight="600" figures>
            {cost.sum}
          </Words>
          {cost.how ? <Words record="whole">{cost.how}</Words> : null}
        </Said>
      ) : null}
    </View>
  );
}

/** One lesson, whole, beside the list: read here, and changed by the managers. */
export function OpenLesson({ id, read, w, acts, onClose, onAsk }: Base & { id: string | null; read: LessonsRead; onAsk: (e: Entry, what: 'confirm' | 'correct' | 'aside') => void }) {
  return id ? <Opened key={id} id={id} read={read} w={w} acts={acts} onClose={onClose} onAsk={onAsk} /> : null;
}

function Opened({ id, read, w, acts, onClose, onAsk }: Omit<Parameters<typeof OpenLesson>[0], 'id'> & { id: string }) {
  const { locale, m } = useLook();
  const e = [...read.drafts, ...read.lessons].find((x) => x.id === id);
  const lessons = useEntries('lessons');
  const looked = useLooked(id, !!e, lessons);
  const talk = useSaidOf({ type: 'register_entry', id });
  if (!e) return <AwaitedPanel looked={looked} reading={lessons} title={m.registerPages.names.lessons} gone={m.registerPages.sheet.notFound} blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} onClose={onClose} />;
  const draft = e.state === 'draft';
  const tags = both(e.tags, locale === 'ar');
  return (
    <Panel
      open
      onClose={onClose}
      title={e.title}
      named
      sub={draft ? w.toConfirm : e.label ? interpolate(w.labelled, { label: e.label }) : undefined}
      foot={
        read.edits ? (
          draft ? (
            <Go wide onPress={() => onAsk(e, 'confirm')}>
              {m.knowledge.scope.confirm}
            </Go>
          ) : null
        ) : null
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        {draft ? <Drafted of={e} /> : null}
        <Told e={e} />
        {draft ? null : <Shared e={e} edits={read.edits} w={w} acts={acts} />}
        <Origins e={e} w={w} />
        {talk ? (
          <Said label={talk.w.title}>
            <SaidOf of={talk} />
          </Said>
        ) : null}
        <Facts
          of={[w.writtenOn(e.raisedOn, e.owner?.name ?? null), ...(tags ? [`${m.knowledge.tags.label}: ${tags}`] : [])]}
        />
        {read.edits ? (
          <View style={{ gap: 10 }}>
            {draft ? null : <Applied e={e} w={w} acts={acts} />}
            <Acts>
              <Act onPress={() => onAsk(e, 'correct')}>{w.correct}</Act>
              <Act onPress={() => onAsk(e, 'aside')}>{draft ? w.notThis : w.aside.act}</Act>
            </Acts>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

function Origins({ e, w }: { e: Entry; w: LessonPageWords }) {
  const { locale, m } = useLook();
  const origins = useOrigins();
  const from = origins.of(e);
  const sources = origins.sources({ m, locale }, e);
  if (!from.length && !sources) return null;
  return (
    <Said label={w.drawnFrom}>
      <View style={{ gap: 6, alignItems: 'flex-start' }}>
        {from.map((o) => (o.href ? <Act key={o.id} href={o.href}>{o.label}</Act> : <Words key={o.id} record="whole">{o.label}</Words>))}
        {sources ? <Words record="whole">{sources}</Words> : null}
      </View>
    </Said>
  );
}

/** Who may learn from it. A manager's press changes the answer at once, and it can be taken back. */
function Shared({ e, edits, w, acts }: { e: Entry; edits: boolean; w: LessonPageWords; acts: LessonActs }) {
  const { m } = useLook();
  const s = m.knowledge.scope;
  const say = useSaid();
  const did = useDid();
  const [scope, setScope] = useState<LessonScope>(e.scope);
  const { share } = acts;
  const { isPending, error } = share.of(e.id);
  if (!edits) return <Said label={s.question}>{s[e.scope === 'organisation' ? 'shared' : 'kept']}</Said>;
  const press = async (next: LessonScope) => {
    if (next === scope || isPending) return;
    let { version } = e;
    const turn = async (to: LessonScope) => {
      version = (await share.mutateAsync({ e: { id: e.id, version }, scope: to })).version;
      setScope(to);
    };
    await turn(next).then(
      () => say.success(w.saved, { label: m.plan.undo, run: did(w.saved, () => turn(scope), () => turn(next)) }),
      () => undefined,
    );
  };
  return (
    <View>
      <Label>{s.question}</Label>
      <Scope value={scope} onChange={(next) => void press(next)} />
      <Refused error={error} w={w} />
    </View>
  );
}

function Scope({ value, onChange }: { value: LessonScope; onChange: (scope: LessonScope) => void }) {
  const { m } = useLook();
  const s = m.knowledge.scope;
  return (
    <View style={{ gap: 8 }}>
      <Answers
        label={s.question}
        answers={[
          { id: 'organisation', words: s.organisation },
          { id: 'project', words: s.project },
        ]}
        chosen={value}
        onAnswer={(id) => onChange(id as LessonScope)}
      />
      <Words as="note" tone="mute">
        {value === 'organisation' ? s.organisationLine : s.projectLine}
      </Words>
    </View>
  );
}

/** Whether it has been applied since: kept with a press, and taken back with another. */
function Applied({ e, w, acts }: { e: Entry; w: LessonPageWords; acts: LessonActs }) {
  const { m } = useLook();
  const say = useSaid();
  const did = useDid();
  const { status } = acts;
  const { isPending, error } = status.of(e.id);
  if (!e.canSetStatus || e.status === 'applied')
    return e.status === 'applied' ? (
      <Words as="note" weight="600">
        {m.registerPages.statuses.lesson.applied}
      </Words>
    ) : null;
  const press = async () => {
    const was = e.status;
    let { version } = e;
    const turn = async (to: string) => {
      version = (await status.mutateAsync({ e: { id: e.id, version }, status: to })).version;
    };
    await turn('applied').then(
      () => say.success(w.appliedDone, { label: m.plan.undo, run: did(w.appliedDone, () => turn(was), () => turn('applied')) }),
      () => undefined,
    );
  };
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Second onPress={() => void press()} waiting={isPending}>
        {w.applied}
      </Second>
      <Refused error={error} w={w} />
    </View>
  );
}

/** Confirms a draft with who may learn from it. What the organisation will read is shown before it is. */
export function ConfirmLesson({ of, w, acts, onClose }: Base & { of: Entry }) {
  const { m } = useLook();
  const tell = useTell();
  const [scope, setScope] = useState<LessonScope>(DEFAULT_LESSON_SCOPE);
  const { confirm } = acts;
  const { isPending, error } = confirm.of(of.id);
  return (
    <Panel
      open
      onClose={onClose}
      title={m.knowledge.scope.confirm}
      about={of.title}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={error} w={w} />
          <Go wide waiting={isPending} onPress={() => confirm.mutate({ e: of, scope }, { onSuccess: () => (tell(w.confirmed), onClose()) })}>
            {m.knowledge.scope.confirm}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 28, paddingBottom: 12 }}>
        <View>
          <Label>{m.knowledge.scope.question}</Label>
          <Scope value={scope} onChange={setScope} />
        </View>
        <View style={{ gap: 14 }}>
          <Words as="name" heading={3} record="whole">
            {of.title}
          </Words>
          <Told e={of} />
        </View>
      </View>
    </Panel>
  );
}

export function LessonAside({ of, w, acts, onClose, onDone }: Base & { of: Entry; onDone: () => void }) {
  const [why, setWhy] = useState('');
  const { aside } = acts;
  const { isPending, error } = aside.of(of.id);
  return (
    <Panel
      open
      onClose={onClose}
      title={w.aside.title}
      about={of.title}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={error} w={w} />
          <Second wide waiting={isPending} onPress={() => aside.mutate({ e: of, reason: why.trim() || null }, { onSuccess: () => (onDone(), onClose()) })}>
            {w.aside.act}
          </Second>
        </View>
      }
    >
      <View style={{ gap: 18, paddingBottom: 12 }}>
        <Words record="whole" weight="600">
          {of.title}
        </Words>
        <Words tone="mute">{w.aside.body}</Words>
        <Field kind="lines" label={w.aside.why} value={why} onChange={(v) => setWhy(v.slice(0, 500))} />
      </View>
    </Panel>
  );
}

function Label({ children }: { children: string }) {
  return (
    <View aria-hidden style={{ marginBottom: 8 }}>
      <Words as="note" weight="600">
        {children}
      </Words>
    </View>
  );
}

/** Writing a lesson down, or correcting one: one line is enough, and what it cost is a manager's to type. */
export function LessonForm({ of, w, acts, onClose, onDone }: Base & { of?: Entry; onDone: () => void }) {
  const { locale, m } = useLook();
  const p = w.panel;
  const k = m.knowledge;
  const people = usePeople();
  const currency = useProjectCurrency();
  const correction = useCorrection<LessonDraft>('lesson', of?.id ?? null, of?.version ?? 0, draftOf(of ?? null, (list) => both(list, locale === 'ar')));
  const { draft, set } = correction;
  const { cost, scope } = draft;
  const [more, setMore] = useState(!!of || !!correction.back);
  const [tried, setTried] = useState(false);
  const sum = costFromDraft(cost, currency);
  const { isPending, error } = of ? acts.correct.of(of.id) : acts.write;
  const press = () => {
    setTried(true);
    if (sum === undefined) setMore(true);
    if (!draft.title.trim() || sum === undefined || isPending) return;
    const close = () => (onDone(), onClose());
    if (!of) {
      const { entry, fields, tags } = asSent(draft, sum);
      void acts.write
        .mutateAsync({ entry: { title: '', description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal', ...entry }, fields, tags: tags ?? [], scope }, { onSuccess: close })
        .then(correction.done, () => undefined);
      return;
    }
    const { changed, version } = correction;
    if (!Object.keys(changed).length) {
      correction.done();
      return close();
    }
    void acts.correct
      .mutateAsync(
        { e: { id: of.id, version }, ...asSent(changed, sum) },
        {
          onSuccess: close,
          onError: (why) => {
            if (httpStatus(why) !== 409) return;
            correction.refused();
            // What stands now may be under a field that is folded away.
            setMore(true);
          },
        },
      )
      .then(correction.done, () => undefined);
  };
  const now = correction.stands;
  const known = costFromDraft(now.cost, currency);
  const costSaid = known ? costLines(locale, known) : null;
  const holder = (people.data?.parties ?? []).flatMap((x) => x.people).find((x) => x.id === now.owner)?.name;
  const stands = useStands<LessonDraft>(correction, {
    title: { label: p.first, said: now.title.trim() },
    happened: { label: p.happened, said: now.happened.trim() },
    learned: { label: p.learned, said: now.learned.trim() },
    next: { label: p.next, said: now.next.trim() },
    about: { label: p.about, said: now.about.trim() },
    cost: { label: k.costOrSaving.label, said: costSaid && [costSaid.amount, costSaid.how].filter(Boolean).join(' · ') },
    tags: { label: k.tags.label, said: now.tags.trim() },
    owner: { label: p.owner, said: holder ?? null },
    scope: { label: k.scope.question, said: k.scope[now.scope === 'organisation' ? 'shared' : 'kept'] },
  });
  const lines = (id: 'happened' | 'learned' | 'next' | 'about', label: string, most: number) => (
    <View>
      <Field kind="lines" label={label} value={draft[id]} onChange={(v) => set({ [id]: v.slice(0, most) })} help={stands.help(id)} />
      {stands.under(id, true)}
    </View>
  );
  const c = k.costOrSaving;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={of ? p.correct : p.title}
      about={of?.title}
      foot={
        <View style={{ gap: 10 }}>
          {error ? httpStatus(error) === 409 && of ? <NotSaved error={error} why={stands.why} /> : <Refused error={error} w={w} /> : null}
          <Go wide onPress={press} waiting={isPending}>
            {of ? p.save : w.add}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        <Brought of={correction} changed={correction.clashes.length > 0} />
        <View>
          <Field kind="lines" label={p.first} value={draft.title} onChange={(v) => set({ title: v.slice(0, 300) })} focused={!of} error={tried && !draft.title.trim() ? p.firstMissing : null} help={stands.help('title')} />
          {stands.under('title', true)}
        </View>
        {lines('happened', p.happened, 1000)}
        {lines('learned', p.learned, 1000)}
        {lines('next', p.next, 1000)}
        {of ? null : (
          <View>
            <Label>{k.scope.question}</Label>
            <Scope value={scope} onChange={(to) => set({ scope: to })} />
          </View>
        )}
        <View style={{ gap: 20 }}>
          <View style={{ alignItems: 'flex-start' }}>
            <Act onPress={() => setMore(!more)} opens={{ id: 'lesson-more', open: more }}>
              {more ? p.less : p.more}
            </Act>
          </View>
          {more ? (
            <View id="lesson-more" style={{ gap: 20 }}>
              <View style={{ gap: 14 }}>
                <View>
                  <Label>{c.label}</Label>
                  <Answers label={c.label} answers={(['none', 'cost', 'saving'] as const).map((id) => ({ id, words: c.kinds[id] }))} chosen={cost.kind} onAnswer={(id) => set({ cost: { ...cost, kind: id as CostKind | 'none' } })} />
                </View>
                {cost.kind === 'none' ? null : (
                  <>
                    <Field
                      kind="number"
                      label={c.amount}
                      value={cost.amount}
                      onChange={(amount) => set({ cost: { ...cost, amount } })}
                      end={
                        <Words tone="mute">
                          {currencyName(locale, currency)}
                        </Words>
                      }
                      error={tried && sum === undefined ? c.invalid : null}
                    />
                    <Field label={c.how} help={c.howHint} value={cost.how} onChange={(how) => set({ cost: { ...cost, how: how.slice(0, 200) } })} />
                  </>
                )}
                {stands.under('cost')}
                <Words as="note" tone="mute">
                  {c.typedOnly}
                </Words>
              </View>
              <View>
                <Field label={k.tags.label} help={stands.help('tags') ?? k.tags.hint} value={draft.tags} onChange={(v) => set({ tags: v.slice(0, 440) })} />
                {stands.under('tags', true)}
              </View>
              <View>
                <Label>{p.owner}</Label>
                <OfPeople>
                  {(parties) => (
                    <>
                      <WhoPick label={p.owner} people={ownersOf(parties)} chosen={draft.owner} onChoose={(owner) => set({ owner })} others={p.others} />
                      {stands.under('owner')}
                    </>
                  )}
                </OfPeople>
              </View>
              {lines('about', p.about, 4000)}
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}
