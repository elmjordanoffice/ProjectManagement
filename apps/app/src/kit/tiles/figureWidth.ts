/** How wide a figure is, in its own size: a digit is never wider than 0.6 of it, nor a mark between them than 0.3. */
export const figureWidth = (value: string): number => [...value].reduce((sum, letter) => sum + (/\p{Nd}/u.test(letter) ? 0.6 : 0.3), 0);
