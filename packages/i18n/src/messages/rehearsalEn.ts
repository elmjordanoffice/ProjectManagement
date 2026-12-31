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
  start: 'Rehearse the project',
  /** What a rehearsal needs, said when the project does not have it yet (docs/design-system.md section 9, the empty state). */
  needs: {
    both: 'This project has no contract and no Schedule yet, so a rehearsal now would find few signs. It finds more once they are in.',
    contract: 'This project has no contract yet, so a rehearsal now would find fewer signs. It finds more once it is read.',
    confirmed: 'Nothing from the contract is confirmed yet, so a rehearsal now would find fewer signs. It finds more once it is.',
    schedule: 'This project has no Schedule yet, so a rehearsal now would find fewer signs. It finds more once it has one.',
  },
  waiting: 'Deputy is joining the signs into ways…',
  failed: 'Deputy couldn’t join the signs into ways this time.',
  deputyOff: 'Deputy is off, so the signs are listed as Almodeer found them, each with what could be changed.',
  /** Before the first one, on a copy that has no Deputy. */
  alone: 'Deputy isn’t set up here, so it lists the signs that Almodeer finds in the records, for you to answer one by one.',
  meanwhile: 'The signs below are listed as they were found, each with what could be changed, and can be answered now.',
  /** One muted line under the answer: how many of Deputy's ways were kept, said only when one was dropped. */
  keptOf: 'Kept {kept} of the {total} ways written',
  droppedWhy: 'Each way is checked against the signs it rests on. One that names a number, a date or a person those signs don’t, or says how likely it is, is left out.',
  order: 'Almodeer orders the ways by how close each is: first those already past a date, then those on the critical path, then what earlier projects have shown, then the rest. None says how likely it is.',
  restsOn: 'Rests on',
  showSigns: plural({ one: 'Show the sign', other: 'Show the {count} signs' }),
  hideSigns: plural({ one: 'Hide the sign', other: 'Hide the {count} signs' }),
  reasonLabel: 'Why',
  reasonCovered: 'What covers it',
  reasonHint: 'Kept with the rehearsal, with who answered and when.',
  earlierNote: 'Read-only, with how each was answered.',
  /** Today's offer (section 7.5). */
  offer: 'Rehearse how the project could fail',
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
    no_room_two_dates: '{task} finishes on {finish} if the rest goes to plan, and the contract gives it two dates, {date} and {altDate}.',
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
};
