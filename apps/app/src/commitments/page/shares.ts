const TENTHS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

/** How much can be said to be done, a tenth at a press. What was said last and what is about to be said stay among them where they stand between two tenths. */
export const sharesAround = (...said: number[]): number[] => [...new Set([...TENTHS, ...said])].sort((a, b) => a - b);
