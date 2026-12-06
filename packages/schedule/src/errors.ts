/** What was wrong with an input the engine refused. */
export type InputErrorCode =
  | 'invalid_date'
  | 'invalid_weekday'
  | 'no_working_days'
  | 'invalid_number'
  | 'duplicate_task'
  | 'unknown_parent'
  | 'parent_cycle'
  | 'missing_constraint_date';

/**
 * Malformed input. This is a bug in the caller (the server validates what people type), not
 * something to show the person, so it throws instead of becoming a schedule issue.
 */
export class ScheduleInputError extends Error {
  override readonly name = 'ScheduleInputError';
  readonly code: InputErrorCode;
  /** The offending value or task id. */
  readonly subject: string;

  constructor(code: InputErrorCode, subject: string, message: string) {
    super(message);
    this.code = code;
    this.subject = subject;
  }
}
