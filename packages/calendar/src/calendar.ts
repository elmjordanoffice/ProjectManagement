/**
 * One interface to a person's own calendar and online meetings, whoever provides them (docs/meetings-and-minutes.md section 8).
 *
 * Every call is made as one person, with that person's own access and nobody else's. Nothing here writes to a calendar but
 * `createEvent`, and the provider sends the invitations the moment it does: there is no way to create without inviting, so it
 * is called only once the person has confirmed. Nothing here changes or deletes an event.
 */

/** Microsoft 365, Google, and the stand-in that tests and the demo use and production refuses. */
export const CALENDAR_PROVIDERS = ['microsoft', 'google', 'stand_in'] as const;
export type CalendarProvider = (typeof CALENDAR_PROVIDERS)[number];

/** `tentative`: pencilled in. `away`: out of the office. Free time, and work from elsewhere, is not listed. Google says only `busy`. */
export type BusyStatus = 'busy' | 'tentative' | 'away';

/** A time somebody is not free. Never what for: a subject, a place or a name that comes with it is dropped as it arrives. */
export interface BusyBlock {
  status: BusyStatus;
  starts: Date;
  ends: Date;
}

/** One address's busy times. Where the calendar can't be read, as for somebody in another organisation, `read` is false and nothing is known. */
export type FreeBusy = { address: string; read: true; busy: BusyBlock[] } | { address: string; read: false };

/** The person's own working hours as their calendar keeps them. */
export interface OwnHours {
  /** An IANA name, such as `Asia/Riyadh`. */
  timeZone: string;
  /** 0 is Sunday. */
  days: number[];
  /** `HH:MM` in that zone. */
  from: string;
  to: string;
}

export interface EventPerson {
  address: string;
  name: string;
  required: boolean;
}

export interface NewEvent {
  /** What the invitation is called: the meeting's purpose. */
  subject: string;
  /** What the invitation says, as plain lines. It goes to everybody invited as it stands. */
  body: string;
  starts: Date;
  ends: Date;
  /** The zone the event is kept in, which a calendar shows beside its time: an IANA name. */
  timeZone: string;
  /** Everybody but the person whose calendar it is, who is its organiser. */
  people: EventPerson[];
  /** Online makes a Teams or a Meet meeting. In person has a place. */
  where: { online: true } | { online: false; place: string };
}

/** What somebody invited answered. `none`: nothing yet. */
export type InvitationAnswer = 'accepted' | 'tentative' | 'declined' | 'none';

/** An event as the calendar holds it now. */
export interface EventState {
  eventId: string;
  starts: Date;
  ends: Date;
  cancelled: boolean;
  /**
   * Null in person. Also null while the provider still makes the meeting, where reading the event again gives it, and where
   * it made the event and no meeting, which the calendar itself can add.
   */
  joinUrl: string | null;
  answers: { address: string; answer: InvitationAnswer }[];
}

/** An online meeting, by the name its provider knows it by. */
export interface OnlineMeeting {
  meetingId: string;
}

export interface MeetingOptions {
  /** Lets the meeting be transcribed, and has it start by itself where the provider can do that. */
  transcription: boolean;
  /** What will mostly be spoken, as a language tag such as `ar-SA` or `en-US`. A provider that takes none leaves it out. */
  language: string | null;
}

export interface TranscriptRef {
  transcriptId: string;
  /** When the provider made it. */
  madeAt: Date;
}

export interface TranscriptLine {
  /** Milliseconds from the transcript's beginning. */
  from: number;
  to: number;
  /** The name the provider gives the speaker. Null where it gives none. */
  speaker: string | null;
  text: string;
  /** The language the provider heard, as its own tag. Null where it says none. */
  language: string | null;
}

export interface Transcript {
  lines: TranscriptLine[];
}

export interface RecordingRef {
  recordingId: string;
  madeAt: Date;
}

export interface Recording {
  /** Such as `video/mp4`. */
  type: string;
  /** How many bytes, where the provider says. */
  size: number | null;
  bytes: ReadableStream<Uint8Array>;
}

export interface Calendar {
  readonly provider: CalendarProvider;
  /** The account's own address, which can be another than the one the person signs in to Almodeer with. Ask for their own busy times by this one. */
  readonly address: string;

  /**
   * When these people are not free, one answer for each address, in the order asked. However many addresses and however long a
   * time is asked for, the provider's own limits are kept inside. One calendar that can't be read doesn't fail the others.
   */
  freeBusy(ask: { addresses: string[]; from: Date; to: Date }): Promise<FreeBusy[]>;

  /** The person's own working hours, to compare with Almodeer's. Nobody else's are ever asked for. Null where they can't be read: Google gives them to no app. */
  ownHours(): Promise<OwnHours | null>;

  /**
   * Creates the event in the person's own calendar, which sends the invitations at once. Call it only after the person has
   * confirmed. `key` names this one booking: asked again with the same key, as after an answer that never came, it returns the
   * event already made and invites nobody twice. A UUID will do.
   */
  createEvent(event: NewEvent, key: string): Promise<EventState>;

  /** The event as it is now: moved, cancelled, who answered what. `not_found` once it is gone from the calendar. */
  readEvent(eventId: string): Promise<EventState>;

  /** The online meeting behind a join link. Needs the permissions of `transcripts`, as everything below does. */
  findOnlineMeeting(joinUrl: string): Promise<OnlineMeeting>;

  /** Asks for the meeting to be transcribed. `startsItself` says whether somebody must still press it in the meeting. */
  setMeetingOptions(meetingId: string, options: MeetingOptions): Promise<{ startsItself: boolean }>;

  /** Every transcript of the meeting, oldest first: transcription stopped and started again makes two. None yet is an empty list. */
  listTranscripts(meetingId: string): Promise<TranscriptRef[]>;
  readTranscript(meetingId: string, transcriptId: string): Promise<Transcript>;

  /** Every recording of the meeting, oldest first. Needs the permissions of `recordings`. */
  listRecordings(meetingId: string): Promise<RecordingRef[]>;
  readRecording(meetingId: string, recordingId: string): Promise<Recording>;
}

/**
 * What a person lets Almodeer do with their account, asked for when it is first needed and never before: `meetings` as they
 * connect, `transcripts` when they first leave "Minutes from the transcript" on, `recordings` when one is first to be read.
 * Each holds the ones before it.
 */
export const CONNECTION_USES = ['meetings', 'transcripts', 'recordings'] as const;
export type ConnectionUse = (typeof CONNECTION_USES)[number];

/** Whose calendar, in which organisation: a connection belongs to the two together. */
export interface Whose {
  userId: string;
  orgId: string;
}

/** Where the server and its jobs get a person's calendar. */
export interface Calendars {
  /**
   * The calendar this person connected, for a request or a job that runs as them. Throws `not_connected` where there is none,
   * and `consent_needed` where the person hasn't agreed to this use yet. It reads the connection and asks the provider nothing.
   */
  of(whose: Whose, use?: ConnectionUse): Promise<Calendar>;
}
