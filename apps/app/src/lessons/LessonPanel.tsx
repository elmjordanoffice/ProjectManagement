import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { DEFAULT_LESSON_SCOPE, type CostKind, type LessonScope } from '@almodeer/domain';
import type { LessonPageWords } from '@almodeer/i18n';
import { Act, Acts, Answers, Facts, Field, Go, Loading, NotLoaded, NotSaved, Panel, Second, useLook, useTell, Words } from '../kit';
import { costDraftOf, costFromDraft, useProjectCurrency } from '../knowledge/cost';
import { costLines, tagsFrom } from '../knowledge/words';
import { httpStatus } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useEntry, type Entry } from '../registers/data';
import { Drafted } from '../registers/log/Part';
import { ownersOf } from '../registers/log/pick';
import { WhoPick } from '../registers/log/WhoPick';
import { usePeople } from '../screens/hooks';
import { useDid } from '../state/history';
import { useDraft } from '../task/drafts';
import { costOf, useOrigins, written, type LessonActs, type LessonsRead } from './useLessons';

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
        <Said label={m.knowledge.costOrSaving.label}>
          <Words weight="600" figures>
            {cost.amount}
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
  const e = [...read.drafts, ...read.lessons].find((x) => x.id === id) ?? null;
  // Someone who opens a lesson the list doesn't hold is told what the server says of it.
  const detail = useEntry(e ? null : id);
  if (!e)
    return (
      <Panel open onClose={onClose} title={m.registerPages.names.lessons}>
        {detail.isLoading ? <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} /> : <NotLoaded error={detail.error ?? new Error(m.registerPages.sheet.notFound)} onRetry={() => void detail.refetch()} />}
      </Panel>
    );
  const draft = e.state === 'draft';
  const tags = both(e.tags, locale === 'ar');
  return (
    <Panel
      open
      onClose={onClose}
      title={e.title}
      named
      sub={draft ? w.toConfirm : (e.label ?? undefined)}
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
  if (!edits) return <Said label={s.question}>{s[e.scope === 'organisation' ? 'shared' : 'kept']}</Said>;
  const press = async (next: LessonScope) => {
    if (next === scope || share.isPending) return;
    let { version } = e;
    const turn = async (to: LessonScope) => {
      version = (await share.mutateAsync({ id: e.id, version, scope: to })).version;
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
      <Refused error={share.error} w={w} />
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
      version = (await status.mutateAsync({ id: e.id, version, status: to })).version;
    };
    await turn('applied').then(
      () => say.success(w.appliedDone, { label: m.plan.undo, run: did(w.appliedDone, () => turn(was), () => turn('applied')) }),
      () => undefined,
    );
  };
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Second onPress={() => void press()} waiting={status.isPending}>
        {w.applied}
      </Second>
      <Refused error={status.error} w={w} />
    </View>
  );
}

/** Confirms a draft with who may learn from it. What the organisation will read is shown before it is. */
export function ConfirmLesson({ of, w, acts, onClose }: Base & { of: Entry }) {
  const { m } = useLook();
  const tell = useTell();
  const [scope, setScope] = useState<LessonScope>(DEFAULT_LESSON_SCOPE);
  const { confirm } = acts;
  return (
    <Panel
      open
      onClose={onClose}
      title={m.knowledge.scope.confirm}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={confirm.error} w={w} />
          <Go wide waiting={confirm.isPending} onPress={() => confirm.mutate({ e: of, scope }, { onSuccess: () => (tell(w.confirmed), onClose()) })}>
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
  return (
    <Panel
      open
      onClose={onClose}
      title={w.aside.title}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={aside.error} w={w} />
          <Second wide waiting={aside.isPending} onPress={() => aside.mutate({ e: of, reason: why.trim() || null }, { onSuccess: () => (onDone(), onClose()) })}>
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
  const [draft, setDraft] = useDraft('lesson:new');
  const [title, setTitle] = useState(of?.title ?? draft);
  const [happened, setHappened] = useState(of ? written(of, 'whatHappened') : '');
  const [learned, setLearned] = useState(of ? written(of, 'learned') : '');
  const [next, setNext] = useState(of ? written(of, 'nextTime') : '');
  const [about, setAbout] = useState(of?.description ?? '');
  const [cost, setCost] = useState(() => costDraftOf(of ? costOf(of) : null));
  const [tags, setTags] = useState(both(of?.tags ?? [], locale === 'ar'));
  const [scope, setScope] = useState<LessonScope>(DEFAULT_LESSON_SCOPE);
  const [owner, setOwner] = useState<string | null>(of?.owner?.id ?? null);
  const [more, setMore] = useState(!!of);
  const [tried, setTried] = useState(false);
  const sum = costFromDraft(cost, currency);
  const save = of ? acts.correct : acts.write;
  const press = () => {
    setTried(true);
    if (sum === undefined) setMore(true);
    if (!title.trim() || sum === undefined || save.isPending) return;
    const given = {
      entry: { title: title.trim(), description: about.trim() || null, ownerPersonId: owner, namedPersonIds: of ? of.named.map((n) => n.id) : [], reviewOn: of?.reviewOn ?? null, sharing: of?.sharing ?? ('internal' as const) },
      fields: { ...((of?.fields ?? {}) as Record<string, unknown>), whatHappened: happened.trim() || null, learned: learned.trim() || null, nextTime: next.trim() || null, costOrSaving: sum },
      tags: tagsFrom(tags),
    };
    const done = { onSuccess: () => (setDraft(''), onDone(), onClose()) };
    if (of) acts.correct.mutate({ e: of, ...given }, done);
    else acts.write.mutate({ ...given, scope }, done);
  };
  const type = (words: string) => {
    setTitle(words.slice(0, 300));
    if (!of) setDraft(words.slice(0, 300));
  };
  const c = k.costOrSaving;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={of ? p.correct : p.title}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={save.error} w={w} />
          <Go wide onPress={press} waiting={save.isPending}>
            {of ? p.save : w.add}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        <Field kind="lines" label={p.first} value={title} onChange={type} focused={!of} error={tried && !title.trim() ? p.firstMissing : null} />
        <Field kind="lines" label={p.happened} value={happened} onChange={(v) => setHappened(v.slice(0, 1000))} />
        <Field kind="lines" label={p.learned} value={learned} onChange={(v) => setLearned(v.slice(0, 1000))} />
        <Field kind="lines" label={p.next} value={next} onChange={(v) => setNext(v.slice(0, 1000))} />
        {of ? null : (
          <View>
            <Label>{k.scope.question}</Label>
            <Scope value={scope} onChange={setScope} />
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
                  <Answers label={c.label} answers={(['none', 'cost', 'saving'] as const).map((id) => ({ id, words: c.kinds[id] }))} chosen={cost.kind} onAnswer={(id) => setCost({ ...cost, kind: id as CostKind | 'none' })} />
                </View>
                {cost.kind === 'none' ? null : (
                  <>
                    <Field
                      kind="number"
                      label={c.amount}
                      value={cost.amount}
                      onChange={(amount) => setCost({ ...cost, amount })}
                      end={
                        <Words tone="mute">
                          {currency}
                        </Words>
                      }
                      error={tried && sum === undefined ? c.invalid : null}
                    />
                    <Field label={c.how} help={c.howHint} value={cost.how} onChange={(how) => setCost({ ...cost, how: how.slice(0, 200) })} />
                  </>
                )}
                <Words as="note" tone="mute">
                  {c.typedOnly}
                </Words>
              </View>
              <Field label={k.tags.label} help={k.tags.hint} value={tags} onChange={(v) => setTags(v.slice(0, 440))} />
              <View>
                <Label>{p.owner}</Label>
                <WhoPick label={p.owner} people={ownersOf(people.data?.parties ?? [])} chosen={owner} onChoose={setOwner} others={p.others} />
              </View>
              <Field kind="lines" label={p.about} value={about} onChange={(v) => setAbout(v.slice(0, 4000))} />
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}
