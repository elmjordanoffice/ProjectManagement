/**
 * What can go wrong with a connected account, in one list for every provider (docs/meetings-and-minutes.md section 8.2).
 * A code is all that is kept and logged: what a provider says of a failure can hold an address or a subject, and is never passed on.
 */
export const CALENDAR_ERRORS = [
  /** No account is connected, or the connection ended: the person took it back, their password changed, or it was not used for too long. Connecting again mends it. */
  'not_connected',
  /** The connection works, and lacks the permission for this: the person is asked for it, and then it goes on. */
  'consent_needed',
  /** The person's organisation lets nobody give this permission but its IT administrator. */
  'admin_approval_needed',
  /** The account can't make online meetings: Teams or Meet is not part of it, or is switched off for it. */
  'online_not_allowed',
  /** The organisation's settings keep apps from reading transcripts. */
  'transcripts_blocked',
  /** The provider no longer keeps this meeting's transcript or recording. */
  'meeting_expired',
  /** The event, the meeting, the transcript or the recording is not there. */
  'not_found',
  /** Too much was asked at once. `retryAfterSeconds` says when to ask again. */
  'throttled',
  /** No answer, or one that makes no sense. Trying again may help. */
  'provider_error',
] as const;
export type CalendarErrorCode = (typeof CALENDAR_ERRORS)[number];

/** The codes that pass by themselves, so a job tries again and a person is not asked to do anything. */
export const PASSES: readonly CalendarErrorCode[] = ['throttled', 'provider_error'];

export class CalendarError extends Error {
  override readonly name = 'CalendarError';

  constructor(
    readonly code: CalendarErrorCode,
    /** How long the provider asks to be left alone, where it says so. */
    readonly retryAfterSeconds: number | null = null,
    /** The provider's answer, as a number for the log: an HTTP status, and never its words. */
    readonly status: number | null = null,
  ) {
    super(code);
  }
}
