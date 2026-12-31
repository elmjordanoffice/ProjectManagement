import { View } from 'react-native';
import type { CommitmentPageWords } from '@almodeer/i18n';
import type { AskedHow } from '../commitments/page/asks';
import { letterKey } from '../commitments/page/dateLetter';
import type { Piece } from '../commitments/page/view';
import { Act, Acts, Facts, Row, Rows, Words } from '../kit';
import { useLetter, type Letter } from '../matters/letter';

interface LettersProps {
  cw: CommitmentPageWords;
  /** They were asked: by the letter, once it went, or in person. */
  onAsked: (id: string, how: Exclude<AskedHow, 'here'>) => void;
  /** Late work of whoever the app can't reach, in the order of the page. */
  away: readonly Piece[];
  letterTo: (piece: Piece) => Letter;
  /** Which of them is read, by the piece's id. */
  reading: string | null;
  onReading: (id: string | null) => void;
}

/** The letters to whoever the app can't reach, one read at a time with the others under it. A letter stays as it was changed while another is read. */
export function Letters({ cw, onAsked, away, letterTo, reading, onReading }: LettersProps) {
  return away.map((piece) => (
    <OneLetter
      key={piece.id}
      cw={cw}
      onAsked={onAsked}
      piece={piece}
      letter={letterTo(piece)}
      open={reading === piece.id}
      onOpen={(open) => onReading(open ? piece.id : null)}
      others={away.filter((c) => c !== piece)}
      onOther={onReading}
    />
  ));
}

interface OneLetterProps extends Pick<LettersProps, 'cw' | 'onAsked'> {
  piece: Piece;
  letter: Letter;
  open: boolean;
  onOpen: (open: boolean) => void;
  others: readonly Piece[];
  onOther: (id: string) => void;
}

/** The letter to one of them: why it is one, and that they were asked in person where that was sooner. */
function OneLetter({ cw, onAsked, piece, letter, open, onOpen, others, onOther }: OneLetterProps) {
  const under = (
    <>
      <View style={{ gap: 2 }}>
        <Words as="note" tone="mute">
          {cw.unreached(
            piece.owners.map((p) => p.name),
            piece.owners.every((p) => !p.ours),
          )}
        </Words>
        <Acts>
          <Act
            small
            onPress={() => {
              onOpen(false);
              onAsked(piece.id, 'person');
            }}
          >
            {cw.inPerson}
          </Act>
        </Acts>
      </View>
      {others.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Words as="note" weight="600" heading={3}>
            {cw.others}
          </Words>
          <Rows label={cw.others}>
            {others.map((c) => (
              <Row key={c.id} plain name={c.name} note={<Facts of={[cw.names(c.owners.map((p) => p.name)), cw.lateBy(c.lateBy, c.milestone)]} />} open={{ onPress: () => onOther(c.id) }} />
            ))}
          </Rows>
        </View>
      ) : null}
    </>
  );
  return useLetter(letterKey(piece), letter, () => onAsked(piece.id, 'letter'), { open, onOpen, under }).panel;
}
