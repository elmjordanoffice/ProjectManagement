import { useState } from 'react';
import type { TileSize } from '@almodeer/tokens';
import type { Matter } from '@almodeer/domain';
import { CardStack, NotSaved, Tile, useFollow, useLook, type StackCard } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { asideOf, isAside } from '../aside';
import { useDayPage, useSays } from '../day';
import { spoken } from '../says';

/** A matter as a card: what it is about, and what it does. */
interface Stacked extends Omit<StackCard, 'answers'> {
  answers: { id: string; words: string; press: () => void }[];
}

function useCard(): (matter: Matter) => Stacked {
  const { locale, m } = useLook();
  const press = useFollow();
  const { acts, go, open, say, today, visit } = useDayPage();
  const says = useSays();
  return (matter) => {
    const heading = spoken(says(matter));
    const later = matter.parts.length ? [{ id: 'later', words: say.notNow.act, press: () => void visit.act(matter.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(matter.parts) })) }] : [];
    const to = (words: string, href: string) => ({ id: 'open', words, press: () => press(go({ href })) });
    if (matter.kind === 'look_back') {
      const { decisionId, question } = matter.decision;
      return { id: matter.key, words: question, note: heading, answers: [to(say.matter.openDecision, `/run/decisions/${decisionId}`), ...later] };
    }
    if (matter.kind === 'replan') return { id: matter.key, words: heading, answers: [{ id: 'open', words: say.seeAll(matter.replan.plannedBeforeToday), press: () => open('moves') }, ...later] };
    if (matter.kind === 'facts') return { id: matter.key, words: heading, answers: [to(say.facts.first, `${PAGE_HREF.documents}/review`), ...later] };
    if (!isAside(matter)) return { id: matter.key, words: heading, answers: [to(say.openTasks('tasks' in matter ? matter.tasks.length : 1), `${PAGE_HREF.commitments}?view=list&filter=risk`), ...later] };
    const { record, words, note, acts: does, remind, mark } = asideOf(matter, { locale, m, say, today });
    const about = record ?? words;
    const met = mark && acts.markMet(mark);
    const reminded = visit.of(`${matter.key}:reminded`).did;
    return {
      id: matter.key,
      words: about ?? heading,
      note: [...(about ? [heading] : []), ...(reminded ? [reminded.words] : note.map((n) => n.words))].join('. '),
      answers: [
        ...(met ? [{ id: 'mark', words: say.matter.markMet, press: () => void visit.act(matter.key, async () => ({ words: say.matter.marked, undo: await met() })) }] : []),
        ...does.slice(0, 1).map(({ words: does, opens }) => ({ id: 'open', words: does, press: () => ('form' in opens ? open(opens.form === 'value' ? { value: opens.benefitId } : opens.form) : press(go(opens))) })),
        ...(remind && !reminded ? [{ id: 'remind', words: say.matter.remind, press: () => void visit.act(`${matter.key}:reminded`, async () => ({ words: say.matter.reminded, still: true, undo: await acts.remind(remind) })) }] : []),
        ...later,
      ],
    };
  };
}

/** What the page has no tile left for, in one: the front one is answered where it stands, and every other is a press away. */
export function OthersTile({ matters, size }: { matters: readonly Matter[]; size?: TileSize }) {
  const { say, visit } = useDayPage();
  const card = useCard();
  const [last, setLast] = useState<string | null>(null);
  const left = matters.filter((matter) => !visit.of(matter.key).did);
  const cards = left.map((matter) => ({ ...card(matter), chosen: visit.of(matter.key).busy ? 'later' : null }));
  const failed = matters.map((matter) => visit.of(matter.key).error).find(Boolean);
  return (
    <Tile size={size} name={say.othersNeed(Math.max(left.length, 1))}>
      <CardStack
        cards={cards}
        none={say.tiles.othersDone}
        did={last ? visit.of(last).did : null}
        onAnswer={(key, id) => {
          setLast(key);
          cards.find((one) => one.id === key)!.answers.find((one) => one.id === id)!.press();
        }}
      />
      {failed ? <NotSaved error={failed} /> : null}
    </Tile>
  );
}
