/** The reader decides: an option, why, who agreed, and the day to look back on it. Once it is recorded it stands. */
import { useState } from 'react';
import { View } from 'react-native';
import type { DecisionPageWords } from '@almodeer/i18n';
import { DayRuler } from '../drawings';
import { lastDay } from '../commitments/page/useSayWhen';
import { Act, Acts, Field, Go, useBringUp, useLook, useTell, Words } from '../kit';
import { useDraft } from '../task/drafts';
import { peopleOf } from '../registers/log/pick';
import { WhoPicks } from '../registers/log/WhoPick';
import { Label, NearDay, Options, Refused, useNearDay } from './parts';
import { ownOptions } from './view';
import type { DecisionActs, DecisionRead } from './useDecision';
import { Weighing } from './Weighing';

const MOST = 2000;

export function Own({ read, acts, w, onBack }: { read: DecisionRead; acts: DecisionActs; w: DecisionPageWords; /** Back to asking the sponsor, where it was written for them. */ onBack?: (() => void) | undefined }) {
  const { layout, m } = useLook();
  const tell = useTell();
  const { decision, options, today } = read.of;
  const [chosen, setChosen] = useState<string | null>(null);
  const [why, setWhy] = useDraft(`decision:${decision.id}`);
  const [agreed, setAgreed] = useState<string[]>([]);
  const [newDue, setNewDue] = useState<string | null>(null);
  const look = useNearDay(today, null);
  const moves = decision.kind === 'slip' && chosen === 'move_date';
  const opened = useBringUp(moves ? 'moves' : null);
  const involved = new Set(decision.involved.map((p) => p.id));
  // Whoever decides doesn't agree with themselves, and those it involves are the first to be named.
  const people = peopleOf(read.parties)
    .filter((p) => p.id !== read.manager?.id)
    .sort((a, b) => Number(involved.has(b.id)) - Number(involved.has(a.id)));
  const missing = !chosen ? w.missing.option : moves && !newDue ? w.missing.date : !why.trim() ? w.missing.why : null;
  const { decide } = acts;
  const record = () => {
    if (missing || !chosen || decide.isPending) return;
    decide.mutate({ optionId: chosen, reason: why.trim(), agreedWith: agreed, lookBackOn: look.on, newDueOn: moves ? newDue : null }, { onSuccess: () => (setWhy(''), tell(w.recorded)) });
  };
  if (!options.length)
    return (
      <View>
        <Words>{w.noneToChoose}</Words>
        <Weighing read={read} acts={acts} w={w} />
      </View>
    );
  return (
    <View style={{ gap: 24 }}>
      <View>
        <Label>{w.was}</Label>
        <Options read={read} options={options} chosen={chosen} onChoose={setChosen} label={w.was} w={w} />
        {ownOptions(options).length ? <Weighing read={read} acts={acts} w={w} /> : null}
      </View>
      {moves ? (
        <View ref={opened}>
          <Label>{w.newDue.label}</Label>
          <DayRuler today={today} value={newDue} onChange={setNewDue} label={w.newDue.label} last={lastDay(today)} calendar={read.calendar} notes={[]} />
          <Words as="note" tone="mute" style={{ marginTop: 6 }}>
            {m.money.decisions.newDueHelp}
          </Words>
        </View>
      ) : null}
      <Field kind="lines" label={w.why} help={w.whyHelp} value={why} onChange={(v) => setWhy(v.slice(0, MOST))} />
      {people.length ? (
        <View>
          <Label>{w.agreed}</Label>
          <WhoPicks label={w.agreed} people={people} chosen={agreed} onChoose={setAgreed} others={w.others} />
        </View>
      ) : null}
      <View>
        <Label>{w.look.label}</Label>
        <NearDay none of={look} label={w.look.label} today={today} calendar={read.calendar} w={w} />
      </View>
      <View style={{ gap: 10 }}>
        <Acts>
          <Go onPress={record} waiting={decide.isPending} wide={layout === 'phone'} notYet={missing}>
            {w.record}
          </Go>
          {onBack ? <Act onPress={onBack}>{w.menu.sponsor}</Act> : null}
        </Acts>
        <Refused error={decide.error} />
      </View>
    </View>
  );
}
