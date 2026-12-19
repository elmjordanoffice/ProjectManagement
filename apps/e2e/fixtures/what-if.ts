/**
 * The time machine's fixture scenarios on the Qamar patient portal (docs/foresight.md sections 1 and
 * 14.2), hand-written for the journeys and the server's tests. The days off are dates as Layla types
 * them: Almodeer does not know holiday dates, and these are not called by a holiday's name.
 */

/** What a scenario's changes name, found by name in the plan and the dependency log. */
export interface WhatIfRecords {
  task: (name: string) => string;
  /** The link from one task to the next, by their names. */
  link: (from: string, to: string) => string;
  /** The confirmed dependency whose words hold these. */
  dependency: (words: string) => string;
}

export const WHAT_IF_NAMES = {
  hosting: 'Hosting approved seven weeks late',
  overlap: 'Start the build while the design is reviewed',
  holidays: 'Holidays from 16 to 20 May 2027',
  messaging: 'Move Build secure messaging to after go-live',
} as const;

export type WhatIfKey = keyof typeof WHAT_IF_NAMES;

/** The four scenarios, each with its one change. */
export function whatIfScenarios(r: WhatIfRecords): Record<WhatIfKey, { name: string; changes: unknown[] }> {
  return {
    // "The client's written approval of the hosting company arrives on 3 May 2027."
    hosting: { name: WHAT_IF_NAMES.hosting, changes: [{ kind: 'dependency', entryId: r.dependency('hosting company'), on: '2027-05-03' }] },
    // Build appointment booking starts when UX design and clickable prototype is half done.
    overlap: {
      name: WHAT_IF_NAMES.overlap,
      changes: [{ kind: 'overlap', linkId: r.link('Solution design accepted', 'Build appointment booking'), fromTaskId: r.task('UX design and clickable prototype'), percent: 50 }],
    },
    holidays: { name: WHAT_IF_NAMES.holidays, changes: [{ kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' }] },
    messaging: { name: WHAT_IF_NAMES.messaging, changes: [{ kind: 'defer', taskId: r.task('Build secure messaging') }] },
  };
}

/** The live slider's change on a phone (gate item 9): Client review of the design from 10 to 15 working days. */
export const REVIEW_LONGER = { task: 'Client review of the design', from: 10, to: 15 } as const;
