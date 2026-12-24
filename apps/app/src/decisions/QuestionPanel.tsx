/**
 * A question to decide, written down from anywhere: the question first, then what there is to choose between, who decides
 * and by when. What it is about and its background are folded. The same panel changes one that nobody has been asked yet.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { SPONSOR_ASKS, type SponsorAsk } from '@almodeer/domain';
import type { DecisionPageWords } from '@almodeer/i18n';
import { calendarOf } from '../commitments/page/useSayWhen';
import { Act, Answers, Field, Go, Panel, PickField, useLook, useTell, Words } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useRefreshMoney } from '../money/data';
import { usePlan } from '../plan/data';
import { peopleOf, workOf } from '../registers/log/pick';
import { WhoPick, WhoPicks } from '../registers/log/WhoPick';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useDraft } from '../task/drafts';
import { Label, NearDay, Refused, useNearDay, useDecisionWords, weekStart } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';

/** The most options a decision holds. */
const MOST = 8;
const EVERY_DAY = { isWorkday: () => true };

type Fold = 'about' | 'background' | 'thens';

/** What a question is about, and who is asked about it, folded until it is wanted. */
function useWritten(start: { taskId: string | null; context: string | null; involved: readonly { id: string }[] }) {
  const [task, setTask] = useState(start.taskId);
  const [context, setContext] = useState(start.context ?? '');
  const [involved, setInvolved] = useState<string[]>(start.involved.map((p) => p.id));
  return { task, setTask, context, setContext, involved, setInvolved };
}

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

function About({ of, w, thens, starts }: { of: ReturnType<typeof useWritten>; w: DecisionPageWords; thens?: ReactNode; starts: readonly Fold[] }) {
  const plan = usePlan();
  const people = usePeople();
  const { project } = useSession();
  const [folds, setFolds] = useState<readonly Fold[]>(starts);
  const fold = (id: Fold) => ({ id, open: folds.includes(id), onPress: () => setFolds(folds.includes(id) ? folds.filter((x) => x !== id) : [...folds, id]) });
  const everyone = peopleOf(people.data?.parties ?? []);
  return (
    <View style={{ gap: 8 }}>
      {thens ? (
        <Folded {...fold('thens')} title={w.panel.thens}>
          {thens}
        </Folded>
      ) : null}
      {plan.data && project ? (
        <Folded {...fold('about')} title={w.panel.about}>
          <PickField label={w.panel.task} groups={[...(of.task ? [[{ id: '', words: w.panel.nothing }]] : []), ...workOf(plan.data, of.task)]} chosen={of.task} onChoose={(id) => of.setTask(id || null)} none={w.panel.nothing} />
        </Folded>
      ) : null}
      <Folded {...fold('background')} title={w.panel.background}>
        <Field kind="lines" label={w.panel.context} value={of.context} onChange={(typed) => of.setContext(typed.slice(0, 4000))} />
        {everyone.length ? (
          <View>
            <Label>{w.panel.ask}</Label>
            <WhoPicks label={w.panel.ask} people={everyone} chosen={of.involved} onChoose={of.setInvolved} others={w.others} />
            <Words as="note" tone="mute" style={{ marginTop: 6 }}>
              {w.panel.askHelp}
            </Words>
          </View>
        ) : null}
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
  const [question, setQuestion] = useDraft('decision:new');
  const [options, setOptions] = useState([
    { label: '', then: '' },
    { label: '', then: '' },
  ]);
  const [who, setWho] = useState<string | null>(null);
  const [asked, setAsked] = useState<SponsorAsk | null>(null);
  const by = useNearDay(today, null, weekStart(today, calendar));
  const written = useWritten({ taskId: null, context: null, involved: [] });
  const sponsors = useQuery(trpc.decisions.sponsors.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const everyone = peopleOf(people.data?.parties ?? []);
  const manager = people.data?.parties.flatMap((p) => p.people).find((p) => p.projectRole === 'manager') ?? null;
  const seats = [manager?.id, ...(sponsors.data ?? []).map((s) => s.personId)].flatMap((id) => everyone.filter((p) => p.id === id));
  const sponsor = seats.find((p) => p.id === who && p.id !== manager?.id) ?? null;
  const given = options.filter((o) => o.label.trim());
  // With something to choose between it is a choice; with nothing, an approval, until the person says otherwise.
  const asks: SponsorAsk = asked ?? (given.length ? 'decide' : 'approve');
  const missing = !question.trim() ? w.missing.question : sponsor && asks === 'decide' && !given.length ? w.missing.options : sponsor && asks !== 'decide' && given.length ? m.money.errors.askOwnOptions : null;
  const set = (i: number, change: Partial<(typeof options)[number]>) => setOptions(options.map((o, j) => (j === i ? { ...o, ...change } : o)));
  const save = useMutation({
    mutationKey: [['decisions', 'create']],
    meta: { saysWhy: true },
    mutationFn: async () => {
      const added = await client.decisions.create.mutate({
        projectId: project!.id,
        question: question.trim(),
        context: written.context.trim() || null,
        decideBy: by.on,
        taskId: written.task,
        involved: written.involved,
        options: given.map((o) => ({ label: o.label.trim(), consequence: o.then.trim() || null })),
        ask: sponsor ? { personId: sponsor.id, asks } : null,
      });
      // Kept already, it opens as ready to ask where the asking didn't come through, and nothing is written twice.
      const sent = sponsor && leads ? await client.decisions.addressSponsor.mutate({ id: added.id, version: added.version, personId: sponsor.id, asks, decideBy: by.on, ask: true }).then(() => true, () => false) : false;
      await refresh();
      return { id: added.id, sent };
    },
    onSuccess: ({ id, sent }) => {
      tell(sent && sponsor ? w.askedOf(sponsor.name) : w.panel.added);
      setQuestion('');
      onClose();
      onAdded(id);
    },
  });
  const add = () => !missing && project && !save.isPending && save.mutate();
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
        <Field kind="lines" label={w.panel.question} value={question} onChange={(typed) => setQuestion(typed.slice(0, 500))} focused />
        <View style={{ gap: 20 }}>
          {options.map((o, i) => (
            <Field key={i} label={labels[i] ?? w.nextOption(i + 1)} value={o.label} onChange={(typed) => set(i, { label: typed.slice(0, 500) })} focused={i > 1 && i === options.length - 1} />
          ))}
          {options.length < MOST ? (
            <View style={{ alignItems: 'flex-start', marginTop: -10 }}>
              <Act small onPress={() => setOptions([...options, { label: '', then: '' }])}>
                {w.another}
              </Act>
            </View>
          ) : null}
        </View>
        {seats.length > 1 ? (
          <View style={{ gap: 16 }}>
            <View>
              <Label>{w.panel.who}</Label>
              <WhoPick label={w.panel.who} people={seats} chosen={sponsor?.id ?? manager?.id ?? null} onChoose={(id) => setWho(id)} others={w.others} />
            </View>
            {sponsor ? (
              <View>
                <Label>{w.panel.asks.label}</Label>
                <Answers label={w.panel.asks.label} answers={SPONSOR_ASKS.map((id) => ({ id, words: w.panel.asks[id], does: w.panel.asksDoes[id] }))} chosen={asks} onAnswer={setAsked} />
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
          of={written}
          w={w}
          starts={[]}
          thens={given.length ? options.map((o, i) => (o.label.trim() ? <Field key={i} kind="lines" label={o.label.trim()} value={o.then} onChange={(typed) => set(i, { then: typed.slice(0, 1000) })} /> : null)) : undefined}
        />
      </View>
    </Panel>
  );
}

/** Changes one that is still open and that nobody has been asked. */
export function ChangePanel({ read, acts, w, onClose }: { read: DecisionRead; acts: DecisionActs; w: DecisionPageWords; onClose: () => void }) {
  const tell = useTell();
  const { decision, today } = read.of;
  const [question, setQuestion] = useState(decision.question);
  const by = useNearDay(today, decision.decideBy, weekStart(today, read.calendar));
  const written = useWritten(decision);
  const { update } = acts;
  const save = () =>
    question.trim() && !update.isPending && update.mutate({ question: question.trim(), context: written.context.trim() || null, decideBy: by.on, taskId: written.task, involved: written.involved }, { onSuccess: () => (tell(w.panel.saved), onClose()) });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.panel.change}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={update.error} />
          <Go wide onPress={save} waiting={update.isPending} notYet={question.trim() ? null : w.missing.question}>
            {w.panel.save}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 28, paddingBottom: 12 }}>
        <Field kind="lines" label={w.panel.question} value={question} onChange={(typed) => setQuestion(typed.slice(0, 500))} />
        <View>
          <Label>{w.panel.when}</Label>
          <NearDay of={by} label={w.panel.when} today={today} calendar={read.calendar} w={w} />
        </View>
        <About of={written} w={w} starts={['about', 'background']} />
      </View>
    </Panel>
  );
}
