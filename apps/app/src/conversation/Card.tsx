import { View } from 'react-native';
import { cardButton, saidLaterLine, speakerAgreedLine } from '@almodeer/i18n';
import { corner, corners } from '@almodeer/tokens';
import { Act, Acts, NotSaved, useLook, Words } from '../kit';
import { DeputyStone } from '../ui/DeputyStone';
import type { WaitingCard } from './data';
import { Quoted } from './Saying';
import { useTalk } from './talk';

/** What a card's own press does, in the fewest words: the day already stands over it. */
function keepWords(w: ReturnType<typeof useTalk>['w'], card: WaitingCard): string {
  switch (card.draft.kind) {
    case 'commitment':
    case 'task':
      return card.place?.in === 'backlog' ? w.keep.backlog : w.keep.plan;
    case 'decision':
      return w.keep.decision;
    case 'request':
      return w.keep.request;
    default:
      return w.keep.register;
  }
}

/** What was said and waits to be recorded, with the words it came from. Beside its message where there is room, else under it. */
export function Card({ card }: { card: WaitingCard }) {
  const { c, lift, locale } = useLook();
  const { w, held, waiting, beside, acts, to, open } = useTalk();
  const { kind } = card.draft;
  // The person who said it is asked first, and it is theirs alone to answer.
  const asked = card.may.say && !card.may.record;
  const button = cardButton(locale, { kind, inBacklog: card.place?.in === 'backlog', due: card.due, today: held.today, needsTitle: card.needsTitle, gap: card.gap });
  const busy = acts.busy(card.id);
  const why = acts.why(card.id);
  const small = (words: string) => (
    <Words as="small" tone="mute" style={{ marginTop: 6 }}>
      {words}
    </Words>
  );
  return (
    <View role="group" aria-label={card.title} aria-busy={busy} style={{ alignSelf: 'stretch', maxWidth: 460, marginTop: beside ? 0 : 12, padding: 16, paddingBottom: 8, borderRadius: corners.choice, ...corner, backgroundColor: c.raised, boxShadow: lift }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {card.origin === 'deputy' ? <DeputyStone size={16} /> : null}
        <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
          {asked ? w.promised : w.kindOf(kind, card.proposedBy)}
        </Words>
      </View>
      {/* Without a name of its own yet, the words it came from say what it is, once. */}
      {card.needsTitle && beside ? null : (
        <Words weight="500" record="whole" tight style={{ marginTop: 6 }}>
          {card.title}
        </Words>
      )}
      {card.due ? (
        <Words as="note" tone="mute">
          {w.byDay(card.due)}
        </Words>
      ) : null}
      {beside
        ? card.quotes.map((quote) => (
            <View key={`${quote.messageId} ${quote.words}`}>
              {quote.asked ? small(w.records.waiting.asked) : quote.reason ? small(w.records.waiting.reason) : null}
              <Quoted by={w.nameOf(quote.by?.name ?? null)} words={quote.words} people={quote.people} records={quote.records} onPress={() => to(quote.messageId)} />
            </View>
          ))
        : null}
      {card.saidLater ? (
        <>
          {small(saidLaterLine(locale, card.saidLater.on))}
          <Quoted by={w.nameOf(card.saidLater.by?.name ?? null)} words={card.saidLater.words} people={card.saidLater.people} records={card.saidLater.records} onPress={() => to(card.saidLater!.messageId)} />
        </>
      ) : null}
      {card.changed ? small(w.records.waiting.changed) : null}
      {card.speaker && card.speakerAgreed && !asked ? small(speakerAgreedLine(locale, card.speaker.name)) : null}
      {card.origin === 'deputy' && waiting?.deputy.handWritten ? small(w.records.waiting.handWritten) : null}
      {why ? (
        <View style={{ marginTop: 8 }}>
          <NotSaved {...why} />
        </View>
      ) : null}
      <View style={{ marginTop: 4 }}>
        <Acts>
          {asked ? (
            card.speakerAgreed ? (
              <Words as="note">{w.saidRight}</Words>
            ) : (
              <>
                <Act small onPress={() => void acts.sayRight(card)}>
                  {w.records.yours.right}
                </Act>
                <Act small onPress={() => void acts.notMine(card)}>
                  {w.records.yours.not}
                </Act>
              </>
            )
          ) : null}
          {card.may.record ? (
            <Act small said={`${button.words}: ${card.title}`} onPress={() => (button.opensSheet ? open({ is: 'turn', from: { proposalId: card.id } }) : void acts.keep(card))}>
              {button.opensSheet ? w.keep.check : keepWords(w, card)}
            </Act>
          ) : null}
          {card.may.dismiss ? (
            <Act small said={`${w.records.waiting.dismiss}: ${card.title}`} onPress={() => void acts.dismiss(card)}>
              {w.records.waiting.dismiss}
            </Act>
          ) : null}
        </Acts>
      </View>
    </View>
  );
}
