import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { tryHref, type TryChange, type TryExactly } from '@almodeer/domain';
import type { RehearsalPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Act, Acts, Answers, Done, Facts, NotSaved, Reason, useLook, useTell, Words } from '../../kit';
import { land } from '../../kit/parts/landing';
import { useDid } from '../../state/history';
import type { Answer } from '../data';
import type { Item } from './items';
import type { RoomActs, RoomPage } from './usePage';

type Kind = Answer['answer'];
const FOUR: readonly Kind[] = ['risk', 'tried', 'covered', 'not_likely'];
/** Which of the two that ask for words was pressed, and the words written for each. */
interface Typed {
  asking: 'covered' | 'not_likely' | null;
  covered: string;
  not_likely: string;
}
const NOTHING: Typed = { asking: null, covered: '', not_likely: '' };
const plain = (text: string) => text.replace(/[\u2066-\u2069]/g, '');

/** The answer to one way to fail: one of four, two of which ask for words of the person's own before they are kept. An answer can be changed as long as the rehearsal is the latest, and taken back on the day it was given. */
export function Answering({ item, name, tries, page, acts, w }: { item: Item; name: string; /** What "Open in What if…" opens with. */ tries: TryChange | TryExactly | null; page: RoomPage; acts: RoomActs; w: RehearsalPageWords }) {
  const { locale, layout, m } = useLook();
  const router = useRouter();
  const tell = useTell();
  const did = useDid();
  /** The Undo of the answer just given is the history's own step. */
  const step = useRef<(() => void) | null>(null);
  const form = useForm<Typed>('wayAnswer', item.id, NOTHING, { holds: (it) => !!(it.covered.trim() || it.not_likely.trim()) });
  const { asking } = form.written;
  const [changing, setChanging] = useState(false);
  const { live } = page;
  const { answer: given } = item;
  const { answer, takeBack } = acts;
  const mine = answer.variables?.itemId === item.id;
  const stays = takeBack.variables?.itemId === item.id && takeBack.error ? <NotSaved error={takeBack.error} /> : null;
  const saving = mine && answer.isPending;
  const place = `answer:${item.id}`;
  const scenario = () => router.push(tryHref(plain(name), tries, item.id) as Href);
  const send = (kind: Kind, reason: string | null) => {
    if (answer.isPending || takeBack.isPending) return;
    const input = { itemId: item.id, answer: kind, reason, language: locale } as const;
    void answer
      .mutateAsync(input, {
        onSuccess: () => {
          setChanging(false);
          tell(w.said[kind]);
          step.current = did(w.said[kind], () => takeBack.mutateAsync({ itemId: item.id }), () => answer.mutateAsync(input));
          if (kind === 'tried') scenario();
          else land(place);
        },
      })
      .then(form.letGo, () => undefined);
  };
  const undo = () => {
    if (answer.isPending || takeBack.isPending) return;
    if (step.current) step.current();
    else takeBack.mutate({ itemId: item.id }, { onSuccess: () => tell(m.plan.undone) });
  };
  const press = (kind: Kind) => {
    if (kind === 'risk' || kind === 'tried') return send(kind, null);
    form.set({ asking: kind });
    tell(w.reason[kind]);
  };
  if (given && !changing)
    return (
      <View>
        <Done words={w.said[given.answer]} landing={place} {...(given.mayTakeBack && live ? { undo } : null)} />
        {stays}
        {given.reason ? <Words record="whole">{given.reason}</Words> : null}
        <Facts of={w.answeredBy(given.by, given.on)} />
        <Acts>
          {given.riskId ? <Act small href={`/plan/risks?entry=${given.riskId}`}>{w.openRisk}</Act> : null}
          {given.scenarioId ? <Act small href={`/plan/what-if/${given.scenarioId}`}>{w.openScenario}</Act> : given.answer === 'tried' && live ? <Act small onPress={scenario}>{w.answers.tried.words}</Act> : null}
          {live ? (
            <Act small onPress={() => setChanging(true)} landing={place} leaves>
              {w.changing}
            </Act>
          ) : null}
        </Acts>
      </View>
    );
  if (!live) return null;
  const going = saving ? answer.variables!.answer : null;
  return (
    <View style={{ gap: 10 }}>
      <Words weight="600" heading={3} landing={changing}>
        {w.yours}
      </Words>
      <Answers label={w.yours} answers={FOUR.map((id) => ({ id, ...w.answers[id] }))} chosen={going ?? asking ?? given?.answer ?? null} onAnswer={press} />
      {asking && (!going || going === asking) ? (
        <View key={asking} style={{ marginTop: 4, gap: 8 }}>
          <Brought of={form} />
          <Reason kept={null} label={w.reason[asking]} help={w.reason.help} typed={{ written: form.written[asking], write: (words) => form.set({ [asking]: words }) }} saving={saving} onSave={(words) => send(asking, words)} />
        </View>
      ) : null}
      {mine && answer.error ? <NotSaved error={answer.error} /> : null}
      {changing ? (
        <View style={layout === 'phone' ? { marginTop: -4 } : null}>
          <Acts>
            <Act small onPress={() => (setChanging(false), form.set({ asking: null }))} landing={place} leaves>
              {w.keep}
            </Act>
          </Acts>
        </View>
      ) : null}
    </View>
  );
}
