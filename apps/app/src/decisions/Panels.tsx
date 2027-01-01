/** What is asked beside a decision's page: a day to look back on it, what is asked of the sponsor, a risk, how an issue was settled, and what is taken away. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SPONSOR_ASKS, type SponsorAsk } from '@almodeer/domain';
import { formatDate, interpolate, type DecisionPageWords } from '@almodeer/i18n';
import { Act, Answers, Field, Go, Panel, Second, useLook, useTell, Words } from '../kit';
import { optionConsequence, optionLabel } from '../money/decisionWords';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { initialsOf } from '../ui/initials';
import { WhoPick } from '../registers/log/WhoPick';
import { Label, NearDay, Refused, useNearDay, weekStart } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';
import { ownOptions } from './view';

interface Props {
  read: DecisionRead;
  acts: DecisionActs;
  w: DecisionPageWords;
  onClose: () => void;
}

function Foot({ error, children }: { error: unknown; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Refused error={error} />
      {children}
    </View>
  );
}

/** Another day to look back on it, or none. */
export function LookBackPanel({ read, acts, w, onClose }: Props) {
  const { m } = useLook();
  const say = useSaid();
  const did = useDid();
  const { decision, today } = read.of;
  const { lookBack } = acts;
  // The day that was just put back, until the page has read it.
  const was = lookBack.data && lookBack.data.version > decision.version ? lookBack.variables.on : decision.lookBackOn;
  const look = useNearDay(today, was && was > today ? was : null);
  const save = async () => {
    const on = look.on;
    const { version } = decision;
    const turn = (day: string | null) => lookBack.mutateAsync({ on: day, version });
    await turn(on).then(
      () => {
        const undo = did(w.movedTo(on), () => turn(was), () => turn(on));
        say.success(w.movedTo(on), { label: m.plan.undo, run: undo });
        onClose();
      },
      () => undefined,
    );
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.look.label}
      about={read.of.decision.question}
      foot={
        <Foot error={lookBack.error}>
          <Go wide onPress={() => void save()} waiting={lookBack.isPending} notYet={!look.which || (look.which === 'day' && !look.day) ? w.look.missing : null}>
            {look.on ? w.lookOnOf(look.on) : w.panel.save}
          </Go>
        </Foot>
      }
    >
      <View style={{ paddingBottom: 12 }}>
        <NearDay none of={look} label={w.look.label} today={today} calendar={read.calendar} w={w} />
      </View>
    </Panel>
  );
}

/** What is asked of the sponsor and by when: asked at once by the project manager, or kept until it is. */
export function AskPanel({ read, acts, w, onClose }: Props) {
  const { m } = useLook();
  const tell = useTell();
  const { decision, sponsors, options, today } = read.of;
  const was = read.of.ask;
  const own = ownOptions(options).length;
  const [person, setPerson] = useState<string | null>(was?.person.id ?? sponsors[0]?.personId ?? null);
  const [asks, setAsks] = useState<SponsorAsk>(was?.asks ?? (own ? 'decide' : 'approve'));
  const by = useNearDay(today, decision.decideBy, weekStart(today, read.calendar));
  const name = sponsors.find((s) => s.personId === person)?.name ?? was?.person.name ?? '';
  // Its own options are chosen between; an approval and an escalation come with the two answers they have.
  const missing = asks === 'decide' ? (own ? null : m.money.errors.askOptions) : own ? m.money.errors.askOwnOptions : null;
  const { ask } = acts;
  const save = (now: boolean) =>
    person && !missing && !ask.isPending && ask.mutate({ personId: person, asks, decideBy: by.on, ask: now }, { onSuccess: () => (tell(now ? w.askedOf(name) : w.askPanel.prepared), onClose()) });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.askPanel.title}
      about={read.of.decision.question}
      foot={
        <Foot error={ask.error}>
          <Go wide onPress={() => save(read.leads)} waiting={ask.isPending && ask.variables?.ask === read.leads} notYet={missing}>
            {read.leads ? w.askOf(name) : w.askPanel.prepare}
          </Go>
          {read.leads ? (
            <Act onPress={() => save(false)} waiting={ask.isPending && !ask.variables?.ask}>
              {w.askPanel.prepare}
            </Act>
          ) : null}
        </Foot>
      }
    >
      <View style={{ gap: 28, paddingBottom: 12 }}>
        {sponsors.length > 1 ? (
          <View>
            <Label>{w.askPanel.who}</Label>
            <WhoPick label={w.askPanel.who} people={sponsors.map((s) => ({ id: s.personId, name: s.name, initials: initialsOf(s.name), side: 'us' as const, onProject: true }))} chosen={person} onChoose={(id) => id && setPerson(id)} others={w.others} />
          </View>
        ) : null}
        <View>
          <Label>{w.panel.asks.label}</Label>
          <Answers label={w.panel.asks.label} answers={SPONSOR_ASKS.map((id) => ({ id, words: w.panel.asks[id], does: w.panel.asksDoes[id] }))} chosen={asks} onAnswer={setAsks} />
        </View>
        <View>
          <Label>{w.panel.when}</Label>
          <NearDay of={by} label={w.panel.when} today={today} calendar={read.calendar} w={w} />
        </View>
        <Words as="note" tone="mute">
          {w.askPanel.stays}
        </Words>
      </View>
    </Panel>
  );
}

/** A risk drafted from what was chosen, in the words of what follows from it. */
export function RiskPanel({ read, acts, w, onClose }: Props) {
  const { locale } = useLook();
  const tell = useTell();
  const chosen = read.of.decision.chosen!;
  const [title, setTitle] = useState((optionConsequence(locale, chosen) ?? '').slice(0, 300));
  const { raise } = acts;
  const save = () => title.trim() && !raise.isPending && raise.mutate({ optionId: chosen.id, title: title.trim() }, { onSuccess: () => (tell(w.riskPanel.drafted), onClose()) });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.riskPanel.title}
      about={read.of.decision.question}
      foot={
        <Foot error={raise.error}>
          <Go wide onPress={save} waiting={raise.isPending} notYet={title.trim() ? null : w.riskPanel.missing}>
            {w.riskPanel.add}
          </Go>
        </Foot>
      }
    >
      <View style={{ paddingBottom: 12 }}>
        <Field kind="lines" label={w.riskPanel.words} help={w.riskPanel.help} value={title} onChange={(typed) => setTitle(typed.slice(0, 300))} focused />
      </View>
    </Panel>
  );
}

/** How the reading's issue was settled: written from the decision, for a manager to read and change before it is kept. */
export function SettlePanel({ read, acts, w, onClose }: Props) {
  const { locale, m } = useLook();
  const tell = useTell();
  const { decision, issue } = read.of;
  const chosen = decision.chosen;
  const [note, setNote] = useState(
    interpolate(m.money.decisions.settleNote, { date: formatDate(locale, decision.decidedOn!, 'long'), option: chosen ? optionLabel(locale, chosen).replace(/[.]$/, '') : '', reason: decision.reason ?? '' }).trim().slice(0, 1000),
  );
  const { settle } = acts;
  const save = () => note.trim() && !settle.isPending && settle.mutate({ findingId: issue!.id, version: issue!.version, note: note.trim() }, { onSuccess: () => (tell(w.settle.done), onClose()) });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.settle.title}
      about={read.of.decision.question}
      foot={
        <Foot error={settle.error}>
          <Go wide onPress={save} waiting={settle.isPending} notYet={note.trim() ? null : w.settle.missing}>
            {w.settle.save}
          </Go>
        </Foot>
      }
    >
      <View style={{ gap: 20, paddingBottom: 12 }}>
        <Words weight="600" record="whole">
          {issue!.title}
        </Words>
        <Field kind="lines" label={w.settle.note} help={w.settle.help} value={note} onChange={(typed) => setNote(typed.slice(0, 1000))} />
      </View>
    </Panel>
  );
}

/** The options that can be taken away: whatever a person or Deputy wrote. */
export function DropPanel({ read, acts, w, onClose }: Props) {
  const { locale } = useLook();
  const tell = useTell();
  const options = read.of.options.filter((o) => o.origin !== 'code');
  const { removeOption } = acts;
  return (
    <Panel open onClose={onClose} title={w.menu.drop} about={read.of.decision.question}>
      <View role="list" style={{ paddingBottom: 12, gap: 14 }}>
        {options.map((o) => (
          <View key={o.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Words record="whole" style={{ flex: 1 }}>
              {optionLabel(locale, o)}
            </Words>
            <Act small waiting={removeOption.isPending && removeOption.variables === o.id} said={`${w.drop}: ${optionLabel(locale, o)}`} onPress={() => !removeOption.isPending && removeOption.mutate(o.id, { onSuccess: () => (tell(w.dropped), onClose()) })}>
              {w.drop}
            </Act>
          </View>
        ))}
        <Refused error={removeOption.error} />
      </View>
    </Panel>
  );
}

/** A question that isn't needed after all. It is asked once more, because nothing brings it back. */
export function RemovePanel({ read, acts, w, onClose, onGone }: Props & { onGone: () => void }) {
  const { remove } = acts;
  return (
    <Panel
      open
      onClose={onClose}
      title={w.removeAsk.title}
      about={read.of.decision.question}
      foot={
        <Foot error={remove.error}>
          <Go wide waiting={remove.isPending} onPress={() => remove.mutate(undefined, { onSuccess: onGone })}>
            {w.menu.remove}
          </Go>
          <Second onPress={onClose}>{w.removeAsk.keep}</Second>
        </Foot>
      }
    >
      <Words style={{ paddingBottom: 12 }}>{w.removeAsk.body}</Words>
    </Panel>
  );
}
