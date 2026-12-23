import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The rehearsal room (docs/foresight.md section 7), in English: its answer, code's signs in code's own
 * words with their fixed things to change, Deputy's ways, the four answers, rehearsing again, and the
 * readiness item and Today's offer. `rehearsalAr.ts` has exactly the same shape. Code fills every count,
 * date and name.
 */
export const rehearsalEn = {
  title: 'Rehearsal room',
  /** Plan's home row. */
  row: 'How the project could fail, and what we would change',
  /** Before kickoff, and after: the heading reads "the rest of the project". */
  question: 'How could this project fail, and what would we change?',
  questionRest: 'How could the rest of the project fail, and what would we change?',
  start: 'Rehearse the project',
  again: 'Rehearse again',
  /** The answer first: the ways, the closest first. */
  ways: plural({ one: '1 way this project could fail.', other: '{count} ways this project could fail, the closest first.' }),
  waysRest: plural({ one: '1 way the rest of the project could fail.', other: '{count} ways the rest of the project could fail, the closest first.' }),
  /** With Deputy off, or no way kept: the signs, the closest first. */
  signs: plural({ one: '1 sign in the records of how this project could fail.', other: '{count} signs in the records of how this project could fail, the closest first.' }),
  noSigns: 'No sign in the records points to a way this project could fail. The checks run again each time it is rehearsed.',
  notYet: 'Not rehearsed yet',
  never: 'Almodeer reads the contract, the Schedule, the registers and earlier projects’ lessons for signs of how the project could fail; Deputy joins them into ways, with what could be changed now.',
  neverOff: 'Almodeer reads the contract, the Schedule, the registers and earlier projects’ lessons for signs of how the project could fail, each with what could be changed now.',
  /** What a rehearsal needs, said when the project does not have it yet (docs/design-system.md section 9, the empty state). */
  needs: {
    both: 'This project has no contract and no Schedule yet, so a rehearsal now would find few signs. Rehearse again once they are in.',
    contract: 'This project has no contract yet, so a rehearsal now would find fewer signs. Rehearse again once it is read.',
    schedule: 'This project has no Schedule yet, so a rehearsal now would find fewer signs. Rehearse again once it has one.',
  },
  heldOn: 'Rehearsed on {date} by {name}',
  waiting: 'Deputy is joining the signs into ways…',
  failed: 'Deputy couldn’t join the signs into ways this time. Rehearse again in a moment.',
  deputyOff: 'Deputy is off, so the signs are listed as Almodeer found them, each with what could be changed.',
  meanwhile: 'The signs below are listed as they were found, each with what could be changed, and can be answered now.',
  /** One muted line under the answer: how many of Deputy's ways were kept, said only when one was dropped. */
  keptOf: 'Kept {kept} of {total}',
  droppedWhy: 'A way is dropped when it holds a figure, a date or a name its signs do not, or speaks of a chance.',
  order: 'Almodeer orders the ways by how close each is: already past a date first, then on the critical path, then from an earlier project or the outside view, then the rest. No way carries a chance.',
  /** The rules behind the order and the dropping, one tap away. */
  howWorked: 'How the ways are chosen',
  handWritten: 'Demo ways, written by hand until Deputy is connected.',
  /** A way. */
  wayLabel: 'Way {n}',
  restsOn: 'Rests on',
  /** On a phone the signs a way rests on are one tap away. */
  restsOnCount: plural({ one: 'Rests on 1 sign', other: 'Rests on {count} signs' }),
  toChange: 'What could be changed',
  moves: 'Effect: {moves}',
  /** A sign. */
  signsHeading: 'Signs in the records',
  signsCount: plural({ one: '1 sign', other: '{count} signs' }),
  showSigns: plural({ one: 'Show the sign', other: 'Show the {count} signs' }),
  hideSigns: plural({ one: 'Hide the sign', other: 'Hide the {count} signs' }),
  noLonger: 'No longer holds',
  noLongerHeading: 'Held at the last rehearsal, and no longer',
  /** The four answers (section 7.4). */
  answers: {
    risk: 'Make it a risk',
    tried: 'Try it in What if…',
    covered: 'We have this covered',
    not_likely: 'Not likely here',
  },
  answered: {
    risk: 'Made a draft risk',
    tried: 'Tried in What if…',
    covered: 'Covered',
    not_likely: 'Not likely here',
  },
  answeredBy: '{name}, {date}',
  openRisk: 'Open the draft risk',
  openScenario: 'Open the scenario',
  reasonLabel: 'Why',
  reasonCovered: 'What covers it',
  reasonHint: 'Kept with the rehearsal, with who answered and when.',
  save: 'Save',
  cancel: 'Cancel',
  change: 'Change the answer',
  unanswered: plural({ one: '1 still to answer', other: '{count} still to answer' }),
  allAnswered: 'Every one is answered.',
  /** Earlier rehearsals, read-only. */
  earlier: 'Earlier rehearsals',
  earlierNote: 'Read-only, with how each was answered.',
  readOnly: 'An earlier rehearsal: read-only.',
  latest: 'Open the latest rehearsal',
  loadError: 'The rehearsal room couldn’t load.',
  saveFailed: 'That was not kept. Try again.',
  /** Today's offer (section 7.5). */
  offer: 'Rehearse how the project could fail',
  offerWhy: 'Before kickoff, imagine the project has failed and ask why. Almodeer finds the signs in the records; the answers are yours.',
  offerOpen: 'Open the rehearsal room',
  offerDismiss: 'Not now',
  /** Code's own words for each sign (section 7.2). */
  sign: {
    party_task_on_critical_path: '{task}, owed by {party}, is on the critical path.',
    party_task_near_critical_path: plural({
      one: '{task}, owed by {party}, is within 1 working day of the critical path.',
      other: '{task}, owed by {party}, is within {count} working days of the critical path.',
    }),
    no_room_before_date: plural({
      one: '{task} finishes on {finish} if the rest goes to plan, 1 working day before its date of {date} ({source}).',
      other: '{task} finishes on {finish} if the rest goes to plan, {count} working days before its date of {date} ({source}).',
    }),
    no_room_on_date: '{task} finishes on its date of {date} ({source}) if the rest goes to plan, with no room before it.',
    no_room_after_date: plural({
      one: '{task} finishes on {finish} if the rest goes to plan, 1 working day after its date of {date} ({source}).',
      other: '{task} finishes on {finish} if the rest goes to plan, {count} working days after its date of {date} ({source}).',
    }),
    penalty_on_tight_date: 'The confirmed delay penalty ({penalty}) applies to {task}, which has no room before {date}.',
    assumption_under_critical_task: '{number} “{title}” rests on {task}, on the critical path, and is still open.',
    assumption_past: '{number} “{title}” was to be verified by {date}, is still open, and rests on {task}, on the critical path.',
    assumption_dated: '{number} “{title}” is to be verified by {date}, is still open, and rests on {task}, on the critical path.',
    dependency_soon: plural({
      one: '{number} “{title}” is needed by {date}, 1 working day from today, with nothing recorded since it was raised.',
      other: '{number} “{title}” is needed by {date}, {count} working days from today, with nothing recorded since it was raised.',
    }),
    dependency_past: '{number} “{title}” was needed by {date}, with nothing recorded since it was raised.',
    two_dates: '{source} and {altSource} give {task} two dates, {date} and {altDate}; which governs is still open with the client.',
    holidays_missing: '{source} leaves public holidays out of working days, and the project calendar has none entered before {keyDate}.',
    acceptance_without_silence_rule: plural({
      one: '{source} gives a review period of 1 working day, and no confirmed rule says what silence means.',
      other: '{source} gives a review period of {count} working days, and no confirmed rule says what silence means.',
    }),
    acceptance_no_days: '{source} gives a review period, and no confirmed rule says what silence means.',
    one_person_many_critical: plural({ one: 'If {name} is away, 1 critical task waits.', other: 'If {name} is away, {count} critical tasks wait.' }),
    one_person_many_critical_reader: plural({ one: 'If {name} is away, 1 critical task waits.', other: 'If {name} is away, {count} critical tasks wait.' }),
    lesson_offered: 'A lesson from {project}: “{title}”',
    outside_view: plural({
      one: 'Of the organisation’s 1 finished project of the same approach, {after} finished after its first baseline’s date.',
      other: 'Of the organisation’s {count} finished projects of the same approach, {after} finished after their first baseline’s date.',
    }),
    forecast_after_date: 'At the pace so far, {task} is likely on {likely}, after the contract date of {date} ({source}).',
    forecast_after_date_no_key: 'At the pace so far, the finish is likely on {likely}, after the contract date of {date}.',
  },
  /** The fixed things to change (section 7.2), our own words. */
  options: {
    agree_dates_in_writing: 'Agree the dates in writing now',
    second_reviewer: 'Ask for a second reviewer or contact',
    start_unblocked_work: 'Start work that does not wait on it',
    side_by_side: 'Try running tasks side by side',
    move_by_change_request: 'Move work after the date by a change request',
    raise_with_sponsor: 'Raise it with the sponsor now',
    try_penalty_readings: 'Try it in What if… with its penalty readings',
    risk_with_response: 'Make it a risk with a response',
    verify_now: 'Verify it now',
    plan_if_wrong: 'Set what happens if it proves wrong',
    ask_for_word: 'Ask for word now',
    hold_task: 'Hold the task in What if… to see the effect',
    ask_which_governs: 'Ask the client which governs, in writing',
    enter_holidays: 'Enter the holidays',
    try_holidays: 'Try them in What if…',
    ask_silence_rule: 'Ask for one in writing',
    plan_chase: 'Plan the chase before the period ends',
    share_knowledge: 'Share the knowledge',
    plan_cover: 'Plan cover',
    try_side_by_side: 'Try the tasks side by side',
    make_risk: 'Make it a risk',
    try_effect: 'Try its effect',
    hold_time_back: 'Hold time back before the contract date',
    try_options: 'Try the options in What if…',
    prepare_sponsor: 'Prepare the sponsor',
  },
  /**
   * The four of those that name the page of scenarios, as Deputy reads them: the words its recorded
   * evaluation was run on, kept until a live run records them again. No page shows them (E166).
   */
  recordedOptions: {
    try_penalty_readings: 'Try it in the time machine with its penalty readings',
    hold_task: 'Hold the task in the time machine to see the effect',
    try_holidays: 'Try them in the time machine',
    try_options: 'Try the options in the time machine',
  },
  sources: { forecast: 'The finish forecast', outside_view: 'The outside view' },
};
