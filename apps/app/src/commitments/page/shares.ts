const TENTHS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

/** How much can be said to be done, a tenth at a press. A share between two tenths stays among them until it is moved. */
export const sharesAround = (now: number): number[] => [...new Set([...TENTHS, now])].sort((a, b) => a - b);
