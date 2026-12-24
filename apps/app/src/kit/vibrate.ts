/**
 * The moments that are felt in the hand, in the apps for iPhone and Android. Opening, closing, scrolling and a plain press
 * are none of them. The phone's own setting holds, and so does the switch in Settings.
 */
export type Moment =
  /** A date is let go of in the plan. */
  | 'letGo'
  /** Another day passes under the thumb. */
  | 'passed'
  /** The server has recorded an approval or an acceptance. */
  | 'recorded'
  /** A milestone is met, and the server has it. */
  | 'met'
  /** The server refused a change. */
  | 'refused';

/** In a browser nothing is felt (`vibrate.native.ts` has the apps'). */
export function vibrate(_moment: Moment): void {}

/** The person's own choice in Settings. */
export function allowVibration(_on: boolean): void {}
