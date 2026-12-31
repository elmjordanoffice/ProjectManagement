import { isWeb } from '../ui/web';

/**
 * The side that lines of words begin at, or end at, for the `textAlign` of a `Text`. A browser takes left and right as they are.
 * The apps turn the two round in whatever reads from right to left, so there "left" is always where a line begins. A place to
 * write in (`TextInput`) takes them as they are everywhere.
 */
export const begins = (rtl: boolean): 'left' | 'right' => (rtl && isWeb ? 'right' : 'left');
export const ends = (rtl: boolean): 'left' | 'right' => (rtl && isWeb ? 'left' : 'right');
