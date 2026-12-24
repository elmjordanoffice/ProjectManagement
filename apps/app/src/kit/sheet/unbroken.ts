/** A word with more letters than this may part at its hyphen: on a phone it has no line it could stand on whole. */
const WHOLE_UP_TO = 16;

/** "Go-live" and "kick-off" stay on one line: a browser breaks after any hyphen. */
export const unbroken = (words: string): string => words.replace(/[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)+/gu, (word) => (word.length > WHOLE_UP_TO ? word : word.replaceAll('-', '-\u2060')));
