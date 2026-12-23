/**
 * Whether what Deputy wrote says nothing but the sentences it quotes (docs/conversation.md section 12.2). A title or a
 * question stays on a card only when every word of it stands in those sentences, so that no card, and no record made
 * from one, holds a word of a message that is not on it. Nothing is guessed: "sending" is not "send", and «إرسال» is not
 * «سأرسل». What does not pass is kept nowhere, and the card says the sentence itself.
 */

/** The only words that may stand beside a sentence's own: each joins two words, and is neither a name nor a statement. */
const JOINING = new Set(['the', 'a', 'an', 'to', 'of', 'for', 'and', 'in', 'on', 'at', 'with', 'by', 'في', 'من', 'الى', 'على', 'عن', 'مع', 'و']);

/** The words of a text as they are written, but for the marks of vowels, the stretching of a line and the shapes of alef. "I'll" is two, and not "ill". */
const wordsOf = (text: string): string[] => text.normalize('NFKC').replace(/[\p{M}ـ]/gu, '').replace(/[أإآٱ]/gu, 'ا').match(/[\p{L}\p{N}]+/gu) ?? [];
/** One form for the letters Arabic writers write either way at the end of a word, and for capitals. */
const folded = (word: string): string => word.toLowerCase().replace(/ى/gu, 'ي').replace(/ة/gu, 'ه').replace(/[\u0660-\u0669]/gu, (d) => String(d.charCodeAt(0) - 0x0660));

/** A word with and without «و، ف، ب، ك، ل، ال» joined to its front. Taken off only where enough is left to know it by: «كمال» is a man, and not «مال». */
function forms(word: string): string[] {
  const bare = /^[وف]?(?:[بك]?ال|لل)(\p{L}{3,})$/u.exec(word)?.[1] ?? /^[وفبكل](\p{L}{5,})$/u.exec(word)?.[1];
  return bare ? [word, bare] : [word];
}

/** Whether `text` says something, and every word of it stands in `said` or only joins two that do. */
export function inOwnWords(text: string, said: string): boolean {
  const own = wordsOf(said).filter((w) => !JOINING.has(w.toLowerCase()));
  const written = new Set(own);
  const known = new Set(own.flatMap((w) => forms(folded(w))));
  // A sign that is no word can tell something too: "Send the list 🏥".
  const signs = text.normalize('NFKC').match(/[^\p{L}\p{N}\p{M}\p{P}\p{Z}ـ\n]/gu) ?? [];
  if (signs.some((s) => !said.normalize('NFKC').includes(s))) return false;
  const words = wordsOf(text).map((word, i) => ({ word, name: i > 0 && word !== word.toLowerCase() }));
  // Past the first word a capital is a name's: "Will" is a person where the sentence says "I will". «علي» is one too, where it says «على».
  return (
    words.some(({ word }) => !JOINING.has(word.toLowerCase())) &&
    words.every(({ word, name }) => (name ? written.has(word) : JOINING.has(word.toLowerCase()) || forms(folded(word)).some((w) => known.has(w))))
  );
}
