import { askLetter, type Locale } from '@almodeer/i18n';
import type { Letter } from '../../matters/letter';
import type { Piece, Pieces } from './view';

/** What a letter about a piece is kept under on this device, so that it is one letter wherever it is opened. */
export const letterKey = (piece: Pick<Piece, 'id'>): string => `date:${piece.id}`;

/** The letter that asks for the day of late work, to the first who has it: in the reader's language on our side, and in the project's to another company. */
export function dateLetter(piece: Piece, { locale, language, today }: { locale: Locale; language: Locale | null; today: Pieces['today'] }): Letter {
  const to = piece.owners[0]!;
  const written = to.ours ? locale : (language ?? locale);
  return { to, language: written, ...askLetter(written, today, to.name, { title: piece.name, due: piece.due, or: piece.otherDue, held: piece.downstream > 0 }) };
}
