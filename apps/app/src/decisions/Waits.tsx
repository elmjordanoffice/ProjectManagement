/** A question somebody else answers: who holds it and since when, what can be done about it now, and what each answer leads to. */
import { View } from 'react-native';
import type { DecisionPageWords } from '@almodeer/i18n';
import { Act, Acts, Done, Go, Second, useLanding, useLook, useTell, Words } from '../kit';
import { useDid } from '../state/history';
import { initialsOf } from '../ui/initials';
import { Holder } from './Holder';
import { OptionRows, Refused } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';
import { Weighing } from './Weighing';

interface Props {
  read: DecisionRead;
  acts: DecisionActs;
  w: DecisionPageWords;
}

/** With the sponsor, who was asked: the project manager can remind them, once a day, unless it is the sponsor who waits for an answer. */
export function WithSponsor({ read, acts, w }: Props) {
  const tell = useTell();
  const did = useDid();
  const ask = read.of.ask!;
  const { today } = read.of;
  const { remind } = acts;
  const land = useLanding();
  const back = ask.askedBack && !ask.askedBack.answered ? ask.askedBack : null;
  const reminded = ask.remindedOn === today;
  const press = async () => {
    await remind.mutateAsync(true).then(
      () => {
        tell(w.reminded);
        did(w.reminded, () => remind.mutateAsync(false), () => remind.mutateAsync(true));
      },
      () => undefined,
    );
  };
  return (
    <View>
      <Holder who={{ initials: initialsOf(ask.person.name), side: 'us' }} words={w.withName(ask.person.name)} note={w.sinceOf({ me: ask.askedByMe, name: ask.askedBy }, ask.askedOn ?? read.of.decision.raisedOn)} />
      {back ? (
        <View style={{ marginTop: 14, gap: 12 }}>
          <Words>{w.askedBackOf({ me: false, name: back.by }, back.on)}</Words>
          <Acts>
            <Second onPress={() => land('comments')}>{w.askedBack.answer}</Second>
          </Acts>
        </View>
      ) : read.leads ? (
        <View style={{ marginTop: 14 }}>
          {/* What was done takes the button's place, and its height. */}
          <View style={{ minHeight: 52, justifyContent: 'center' }}>
            {reminded ? (
              <Done words={w.reminded} undo={() => remind.mutate(false)} landing="remind" />
            ) : (
              <Acts>
                <Second onPress={() => void press()} waiting={remind.isPending} landing="remind">
                  {w.remindOf(ask.person.name)}
                </Second>
              </Acts>
            )}
          </View>
          {!reminded && ask.remindedOn ? (
            <Words as="note" tone="mute" style={{ marginTop: 6 }}>
              {w.remindedOf(ask.remindedOn)}
            </Words>
          ) : null}
          <Refused error={remind.error} />
        </View>
      ) : null}
    </View>
  );
}

/** For the project manager, read by the co-manager, who prepares its options, and by those it involves. */
export function WithManager({ read, acts, w }: Props) {
  const { m } = useLook();
  const { decision, options, canManage } = read.of;
  const name = read.manager?.name ?? null;
  return (
    <View>
      <Holder who={{ initials: name ? initialsOf(name) : '', side: 'us' }} words={name ? w.withName(name) : w.whose.manager} note={w.sinceOf({ me: false, name: null }, decision.raisedOn)} />
      <View style={{ marginTop: 20 }}>
        {options.length ? <OptionRows read={read} options={options} w={w} /> : <Words tone="mute">{w.noneToChoose}</Words>}
        {canManage ? (
          <>
            <Weighing read={read} acts={acts} w={w} />
            <Words as="note" tone="mute" style={{ marginTop: 14 }}>
              {m.money.decisions.onlyPm}
            </Words>
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Written for the sponsor and not asked: the project manager asks it, changes what is asked, or decides it after all. */
export function ReadyToAsk({ read, acts, w, onChange, onSelf }: Props & { onChange: () => void; /** Null for the co-manager, who doesn't decide. */ onSelf: (() => void) | null }) {
  const { layout } = useLook();
  const tell = useTell();
  const { ask, decision, options } = read.of;
  const name = ask!.person.name;
  const send = () =>
    acts.ask.mutate({ personId: ask!.person.id, asks: ask!.asks, decideBy: decision.decideBy, ask: true }, { onSuccess: () => tell(w.askedOf(name)) });
  return (
    <View>
      <Holder who={{ initials: initialsOf(name), side: 'us' }} words={w.person(name)} note={w.ready.note[read.leads ? 'you' : 'them']} />
      <View style={{ marginTop: 18, gap: 4 }}>
        <Acts>
          {read.leads ? (
            <Go onPress={send} waiting={acts.ask.isPending} wide={layout === 'phone'} landing="remind">
              {w.askOf(name)}
            </Go>
          ) : null}
          <Act onPress={onChange}>{w.menu.change}</Act>
          {onSelf ? <Act onPress={onSelf}>{w.ready.self}</Act> : null}
        </Acts>
        {read.leads ? (
          <Words as="note" tone="mute">
            {w.askPanel.stays}
          </Words>
        ) : null}
        <Refused error={acts.ask.error} />
      </View>
      <View style={{ marginTop: 18 }}>
        <OptionRows read={read} options={options} w={w} />
      </View>
    </View>
  );
}
