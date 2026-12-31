import { useState } from 'react';
import type { TileSize } from '@almodeer/tokens';
import { CardStack, NotSaved, Tile, useFollow, useLook } from '../../kit';
import { asideOf, type AsideMatter } from '../aside';
import { useDayPage, useSays } from '../day';
import { leaving } from '../leave';
import { spoken } from '../says';

/** What the page has no tile left for, in one: the front one is answered where it stands, and every other is a press away. */
export function OthersTile({ matters, size }: { matters: readonly AsideMatter[]; size?: TileSize }) {
  const { locale, m } = useLook();
  const follow = useFollow();
  const { acts, go, open, say, today, visit } = useDayPage();
  const says = useSays();
  const [last, setLast] = useState<string | null>(null);
  const left = matters.filter((matter) => !visit.of(matter.key).did);
  const cards = left.map((matter) => {
    const heading = spoken(says(matter));
    const { record, words, note, acts: does } = asideOf(matter, { locale, m, say, today });
    const about = record ?? words;
    const later = leaving(matter, { acts, say });
    return {
      id: matter.key,
      words: about ?? heading,
      note: [...(about ? [heading] : []), ...note.map((n) => n.words)].join('. '),
      answers: [
        ...does.slice(0, 1).map(({ words, opens }) => ({ id: 'open', words, press: () => ('form' in opens ? open(opens.form === 'value' ? { value: opens.benefitId } : opens.form) : follow(go(opens))) })),
        ...(later ? [{ id: 'later', words: later.words, press: () => void visit.act(matter.key, later.does) }] : []),
      ],
      chosen: visit.of(matter.key).busy ? 'later' : null,
    };
  });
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
