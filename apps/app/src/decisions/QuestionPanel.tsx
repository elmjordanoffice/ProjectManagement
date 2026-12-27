/**
 * A question to decide, written down from anywhere: the question first, then what there is to choose between, who decides
 * and by when. What it is about and its background are folded. The same panel changes one that nobody has been asked yet.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { SPONSOR_ASKS, type SponsorAsk } from '@almodeer/domain';
import { joinList, type DecisionPageWords } from '@almodeer/i18n';
import { calendarOf } from '../commitments/page/useSayWhen';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Answers, Field, Go, Loading, NotLoaded, Panel, PickField, useLook, useTell, Words } from '../kit';
import { httpStatus, useTRPC, useTRPCClient } from '../lib/trpc';
import { useRefreshMoney } from '../money/data';
import { usePlan } from '../plan/data';
import { peopleOf, workOf } from '../registers/log/pick';
import { OfPeople, WhoPick, WhoPicks } from '../registers/log/WhoPick';
import { useStands, type Stands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { usePeople } from '../screens/hooks';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { questionDraftOf, questionFrom, type QuestionDraft } from './draft';
import { Label, NearDay, Refused, useNearDayOf, useDecisionWords, weekStart } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';

/** The most options a decision holds. */
const MOST = 8;
const EVERY_DAY = { isWorkday: () => true };

type Fold = 'about' | 'background' | 'thens';

/** What a question is about, its background and who is asked about it: what is folded until it is wanted. */
type Written = Pick<QuestionDraft, 'task' | 'context' | 'involved'>;

/** A new question, as far as it is written. */
interface NewQuestion extends QuestionDraft {
  options: readonly { label: string; then: string }[];
  /** Who is to decide it, and what is asked of them; null while the panel's own answer stands. */
  who: string | null;
  asked: SponsorAsk | null;
}
const OPTION = { label: '', then: '' };
const NOTHING: NewQuestion = { question: '', context: '', decideBy: null, task: null, involved: [], options: [OPTION, OPTION], who: null, asked: null };

function Folded({ id, title, open, onPress, children }: { id: Fold; title: string; open: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <View style={{ alignItems: 'stretch' }}>
      <View style={{ alignItems: 'flex-start' }}>
        <Act onPress={onPress} opens={{ id: `question-${id}`, open }}>
          {title}
        </Act>
      </View>
      {open ? (
        <View id={`question-${id}`} style={{ marginTop: 8, gap: 20 }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

function About({ of, set, w, thens, starts, stands }: { of: Written; set: (part: Partial<Written>) => void; w: DecisionPageWords; thens?: ReactNode; starts: readonly Fold[]; stands?: Stands<QuestionDraft> }) {
  const plan = usePlan();
  const { project } = useSession();
  const [folds, setFolds] = useState<readonly Fold[]>(starts);
  const fold = (id: Fold) => ({ id, open: folds.includes(id), onPress: () => setFolds(folds.includes(id) ? folds.filter((x) => x !== id) : [...folds, id]) });
  return (
    <View style={{ gap: 8 }}>
      {thens ? (
        <Folded {...fold('thens')} title={w.panel.thens}>
          {thens}
        </Folded>
      ) : null}
      {project && (plan.data || plan.error) ? (
        <Folded {...fold('about')} title={w.panel.about}>
          {plan.data ? (
            <View>
              <PickField label={w.panel.task} groups={[...(of.task ? [[{ id: '', words: w.panel.nothing }]] : []), ...workOf(plan.data, of.task)]} chosen={of.task} onChoose={(id) => set({ task: id || null })} none={w.panel.nothing} />
              {stands?.under('task')}
            </View>
          ) : (
            <NotLoaded error={plan.error} onRetry={() => void plan.refetch()} />
          )}
        </Folded>
      ) : null}
      <Folded {...fold('background')} title={w.panel.background}>
        <View>
          <Field kind="lines" label={w.panel.context} value={of.context} onChange={(typed) => set({ context: typed.slice(0, 4000) })} help={stands?.help('context')} />
          {stands?.under('context', true)}
        </View>
        <View>
          <Label>{w.panel.ask}</Label>
          <OfPeople>
            {(parties) => (
              <>
                <WhoPicks label={w.panel.ask} people={peopleOf(parties)} chosen={of.involved} onChoose={(involved) => set({ involved })} others={w.others} />
                <Words as="note" tone="mute" style={{ marginTop: 6 }}>
                  {w.panel.askHelp}
                </Words>
                {stands?.under('involved')}
              </>
            )}
          </OfPeople>
        </View>
      </Folded>
    </View>
  );
}

/** Writes a new one. Asked of the sponsor by the project manager, it is asked as it is added; the co-manager's waits to be asked. */
export function QuestionPanel({ today, onClose, onAdded }: { today: string; onClose: () => void; onAdded: (id: string) => void }) {
  const { m } = useLook();
  const w = useDecisionWords(today);
  const tell = useTell();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const refresh = useRefreshMoney();
  const plan = usePlan();
  const people = usePeople();
  const { project, projectRole } = useSession();
  const leads = projectRole === 'manager';
  const calendar = plan.data ? calendarOf(plan.data.calendar.workingWeekdays, plan.data.calendar.holidays) : EVERY_DAY;
  const form = useForm<NewQuestion>('question', null, NOTHING);
  const atPress = useGoOn();
  const { question, options, who, asked, decideBy } = form.written;
  // A day that has passed since it was chosen is no day to decide by.
  const by = useNearDayOf(today, decideBy && decideBy >= today ? decideBy : null, weekStart(today, calendar), (on) => form.set({ decideBy: on }));
  const [another, setAnother] = useState(false);
  const sponsors = useQuery(trpc.decisions.sponsors.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const everyone = peopleOf(people.data?.parties ?? []);
  const manager = people.data?.parties.flatMap((p) => p.people).find((p) => p.projectRole === 'manager') ?? null;
  const seats = [manager?.id, ...(sponsors.data ?? []).map((s) => s.personId)].flatMap((id) => everyone.filter((p) => p.id === id));
  // Who can decide is known once both are there. Until then nothing is said of it, and a failure says so.
  const unknown = [people, sponsors].filter((q) => !q.data);
  const unread = unknown.filter((q) => q.error);
  const sponsor = seats.find((p) => p.id === who && p.id !== manager?.id) ?? null;
  const given = options.filter((o) => o.label.trim());
  // With something to choose between it is a choice; with nothing, an approval, until the person says otherwise.
  const asks: SponsorAsk = asked ?? (given.length ? 'decide' : 'approve');
  const missing = !question.trim() ? w.missing.question : sponsor && asks === 'decide' && !given.length ? w.missing.options : sponsor && asks !== 'decide' && given.length ? m.money.errors.askOwnOptions : null;
  const set = (i: number, change: Partial<(typeof options)[number]>) => form.set({ options: options.map((o, j) => (j === i ? { ...o, ...change } : o)) });
  const save = useMutation({
    mutationKey: [['decisions', 'create']],
    meta: { saysWhy: true },
    mutationFn: async () => {
      const added = await client.decisions.create.mutate({
        projectId: project!.id,
        ...questionFrom({ ...form.written, decideBy: by.on }),
        options: given.map((o) => ({ label: o.label.trim(), consequence: o.then.trim() || null })),
        ask: sponsor ? { personId: sponsor.id, asks } : null,
      });
      // Kept already, it opens as ready to ask where the asking didn't come through, and nothing is written twice.
      const sent = sponsor && leads ? await client.decisions.addressSponsor.mutate({ id: added.id, version: added.version, personId: sponsor.id, asks, decideBy: by.on, ask: true }).then(() => true, () => false) : false;
      await refresh();
      return { id: added.id, sent };
    },
    onMutate: atPress,
    onSuccess: ({ id, sent }, _given, goOn) => {
      const words = sent && sponsor ? w.askedOf(sponsor.name) : w.panel.added;
      goOn(() => {
        tell(words);
        onClose();
        onAdded(id);
      }, words);
    },
  });
  const add = () => !missing && project && !save.isPending && void save.mutateAsync().then(form.letGo, () => undefined);
  const labels = [w.panel.first, w.panel.second];
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.panel.title}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={save.error} />
          <Go wide onPress={add} waiting={save.isPending} notYet={missing}>
            {!sponsor ? w.panel.add : leads ? w.addAskOf(sponsor.name) : w.addReadyOf(sponsor.name)}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 28, paddingBottom: 12 }}>
        <Brought of={form} />
        <Field kind="lines" label={w.panel.question} value={question} onChange={(typed) => form.set({ question: typed.slice(0, 500) })} focused />
        <View style={{ gap: 20 }}>
          {options.map((o, i) => (
            <Field key={i} label={labels[i] ?? w.nextOption(i + 1)} value={o.label} onChange={(typed) => set(i, { label: typed.slice(0, 500) })} focused={another && i === options.length - 1} />
          ))}
          {options.length < MOST ? (
            <View style={{ alignItems: 'flex-start', marginTop: -10 }}>
              <Act small onPress={() => (setAnother(true), form.set({ options: [...options, OPTION] }))}>
                {w.another}
              </Act>
            </View>
          ) : null}
        </View>
        {unread[0] ? (
          <View>
            <Label>{w.panel.who}</Label>
            <NotLoaded error={unread[0].error} onRetry={() => void Promise.all(unread.map((q) => q.refetch()))} />
          </View>
        ) : unknown.length ? (
          <Loading blocks={[{ kind: 'drawing', height: 110 }]} />
        ) : null}
        {seats.length > 1 ? (
          <View style={{ gap: 16 }}>
            <View>
              <Label>{w.panel.who}</Label>
              <WhoPick label={w.panel.who} people={seats} chosen={sponsor?.id ?? manager?.id ?? null} onChoose={(id) => form.set({ who: id })} others={w.others} />
            </View>
            {sponsor ? (
              <View>
                <Label>{w.panel.asks.label}</Label>
                <Answers label={w.panel.asks.label} answers={SPONSOR_ASKS.map((id) => ({ id, words: w.panel.asks[id], does: w.panel.asksDoes[id] }))} chosen={asks} onAnswer={(id) => form.set({ asked: id })} />
                <Words as="note" tone="mute" style={{ marginTop: 8 }}>
                  {[asks === 'decide' ? null : w.panel.noOptions, leads ? w.panel.waits : w.ready.note.them].filter(Boolean).join(' ')}
                </Words>
              </View>
            ) : null}
          </View>
        ) : null}
        <View>
          <Label>{w.panel.when}</Label>
          <NearDay of={by} label={w.panel.when} today={today} calendar={calendar} w={w} />
        </View>
        <About
          of={form.written}
          set={form.set}
          w={w}
          starts={form.back ? ['about', 'background', 'thens'] : []}
          thens={given.length ? options.map((o, i) => (o.label.trim() ? <Field key={i} kind="lines" label={o.label.trim()} value={o.then} onChange={(typed) => set(i, { then: typed.slice(0, 1000) })} /> : null)) : undefined}
        />
      </View>
    </Panel>
  );
}

/** Changes one that is still open and that nobody has been asked. What somebody else changes meanwhile stays. */
export function ChangePanel({ read, acts, w, onClose }: { read: DecisionRead; acts: DecisionActs; w: DecisionPageWords; onClose: () => void }) {
  const { locale } = useLook();
  const tell = useTell();
  const plan = usePlan();
  const people = usePeople();
  const { decision, today } = read.of;
  const correction = useCorrection<QuestionDraft>('question', decision.id, decision.version, questionDraftOf(decision));
  const { draft, set, stands: now } = correction;
  const by = useNearDayOf(today, draft.decideBy, weekStart(today, read.calendar), (decideBy) => set({ decideBy }));
  const { update } = acts;
  const names = new Map(peopleOf(people.data?.parties ?? []).map((p) => [p.id, p.name]));
  const stands = useStands<QuestionDraft>(correction, {
    question: { label: w.panel.question, said: now.question },
    context: { label: w.panel.context, said: now.context.trim() },
    decideBy: { label: w.panel.when, said: now.decideBy && w.shortDay(now.decideBy) },
    task: { label: w.panel.task, said: plan.data?.tasks.find((t) => t.id === now.task)?.name ?? null },
    involved: { label: w.panel.ask, said: joinList(locale, now.involved.flatMap((id) => names.get(id) ?? [])) },
  });
  const save = () => {
    if (!draft.question.trim() || update.isPending) return;
    void update
      .mutateAsync({ version: correction.version, ...questionFrom(draft) }, { onSuccess: () => (tell(w.panel.saved), onClose()), onError: (why) => void (httpStatus(why) === 409 && correction.refused()) })
      .then(correction.done, () => undefined);
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.panel.change}
      about={decision.question}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={update.error} changed={stands.why} />
          <Go wide onPress={save} waiting={update.isPending} notYet={draft.question.trim() ? null : w.missing.question}>
            {w.panel.save}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 28, paddingBottom: 12 }}>
        <Brought of={correction} changed={correction.clashes.length > 0} />
        <View>
          <Field kind="lines" label={w.panel.question} value={draft.question} onChange={(typed) => set({ question: typed.slice(0, 500) })} help={stands.help('question')} />
          {stands.under('question', true)}
        </View>
        <View>
          <Label>{w.panel.when}</Label>
          <NearDay of={by} label={w.panel.when} today={today} calendar={read.calendar} w={w} />
          {stands.under('decideBy')}
        </View>
        <About of={draft} set={set} w={w} starts={['about', 'background']} stands={stands} />
      </View>
    </Panel>
  );
}
