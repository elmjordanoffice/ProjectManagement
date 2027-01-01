/**
 * The stand-in for a calendar: for tests and the demo, and refused in production. It answers from calendars written by hand
 * and keeps every call, so a test can count what was created and see what was asked for. Nothing leaves the server.
 */
import { dayStartIn } from '@almodeer/domain';
import type {
  BusyStatus, Calendar, Calendars, ConnectionUse, EventState, FreeBusy, InvitationAnswer, MeetingOptions, NewEvent, OnlineMeeting, OwnHours, Recording, RecordingRef, Transcript, TranscriptRef, Whose,
} from './calendar';
import { CONNECTION_USES } from './calendar';
import { CalendarError, type CalendarErrorCode } from './errors';

/** A calendar as it is written by hand: days and hours on the clock of its own zone. */
export interface WrittenCalendar {
  timeZone: string;
  /** The hours its person works, on that clock. */
  hours?: Omit<OwnHours, 'timeZone'>;
  busy?: { on: string; from: string; to: string; status?: BusyStatus }[];
  /** True for one that can't be read, as somebody's in another organisation. */
  closed?: boolean;
}

/** What an online meeting left behind, by hand. */
export interface WrittenRecord {
  transcripts?: { transcriptId: string; madeAt: Date; transcript: Transcript }[];
  recordings?: { recordingId: string; madeAt: Date; type: string; bytes: Uint8Array }[];
}

export interface StandInData {
  /** By email address. An address that isn't here has nothing in its calendar. */
  calendars?: Record<string, WrittenCalendar>;
  /** By the event's subject. A meeting that isn't here has no transcript. */
  records?: Record<string, WrittenRecord>;
}

/** A call the stand-in was asked for, with what it was asked. */
export interface StandInCall {
  by: string;
  call: keyof Calendar;
  with: unknown[];
}

interface Kept {
  key: string;
  by: string;
  event: NewEvent;
  state: EventState;
}

const HOST = 'https://meet.stand-in.example/';

/** The instant a clock in a zone shows a time on a day. */
const at = (timeZone: string, day: string, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(dayStartIn(timeZone, day).getTime() + (hours! * 60 + minutes!) * 60_000);
};

/**
 * Everything the stand-ins of one server hold together: one person's booking is then in everybody's calendar.
 * An event's own name holds what was booked, so a demo that started again still finds the meetings its people booked before.
 */
export class StandInCalendars implements Calendars {
  readonly calls: StandInCall[] = [];
  readonly events = new Map<string, Kept>();
  /** What the next calls answer with instead, each once, in order: for the tests of what happens when a provider fails. */
  readonly failures: { call: keyof Calendar; error: CalendarErrorCode; retryAfterSeconds?: number }[] = [];
  /** Who has connected, by user id, with their account's address and what they agreed to. */
  private readonly connected = new Map<string, { address: string; use: ConnectionUse }>();

  constructor(readonly data: StandInData = {}) {}

  connect(userId: string, address: string, use: ConnectionUse = 'recordings'): void {
    this.connected.set(userId, { address, use });
  }

  disconnect(userId: string): void {
    this.connected.delete(userId);
  }

  async of({ userId }: Whose, use: ConnectionUse = 'meetings'): Promise<StandInCalendar> {
    const connection = this.connected.get(userId);
    if (!connection) throw new CalendarError('not_connected');
    if (CONNECTION_USES.indexOf(connection.use) < CONNECTION_USES.indexOf(use)) throw new CalendarError('consent_needed');
    return this.calendarOf(connection.address);
  }

  /** The calendar of an account, for a server that keeps its own connections. */
  calendarOf(address: string): StandInCalendar {
    return new StandInCalendar(this, address);
  }

  /** How many times something was asked for. */
  count(call: keyof Calendar): number {
    return this.calls.filter((c) => c.call === call).length;
  }

  /** What a person does in the calendar itself: moves or cancels the meeting, or answers the invitation. */
  change(eventId: string, change: { starts?: Date; ends?: Date; cancelled?: boolean; gone?: boolean; answer?: { address: string; answer: InvitationAnswer } }): void {
    const kept = this.events.get(eventId);
    if (!kept) throw new Error('The stand-in holds no such event');
    const { answer, gone, ...moved } = change;
    Object.assign(kept.state, moved, gone ? { eventId: '' } : {});
    if (answer) kept.state.answers = kept.state.answers.map((a) => (a.address === answer.address ? answer : a));
  }
}

const NAMED = 'standin.';
const nameOf = (key: string, state: Omit<EventState, 'eventId'>) => `${NAMED}${Buffer.from(JSON.stringify([key, state])).toString('base64url')}`;

/** An event this server no longer holds, as it was when it was booked. Null for a name the stand-in didn't give. */
function asBooked(eventId: string): EventState | null {
  try {
    const [, state] = JSON.parse(Buffer.from(eventId.slice(NAMED.length), 'base64url').toString('utf8')) as [string, Omit<EventState, 'eventId'>];
    return { ...state, eventId, starts: new Date(state.starts), ends: new Date(state.ends) };
  } catch {
    return null;
  }
}

const copy = (state: EventState): EventState => ({ ...state, answers: state.answers.map((a) => ({ ...a })) });

export class StandInCalendar implements Calendar {
  readonly provider = 'stand_in';

  constructor(
    private readonly all: StandInCalendars,
    readonly address: string,
  ) {}

  /** Keeps the call, and fails it where a test asked for that. */
  private called(call: keyof Calendar, ...asked: unknown[]): void {
    this.all.calls.push({ by: this.address, call, with: asked });
    const next = this.all.failures.findIndex((f) => f.call === call);
    if (next < 0) return;
    const [failure] = this.all.failures.splice(next, 1);
    throw new CalendarError(failure!.error, failure!.retryAfterSeconds ?? null);
  }

  async freeBusy(ask: { addresses: string[]; from: Date; to: Date }): Promise<FreeBusy[]> {
    this.called('freeBusy', ask);
    const inside = (starts: Date, ends: Date) => starts < ask.to && ends > ask.from;
    return ask.addresses.map((address) => {
      const written = this.all.data.calendars?.[address.toLowerCase()];
      if (written?.closed) return { address, read: false };
      const busy = (written?.busy ?? []).map((b) => ({ status: b.status ?? ('busy' as const), starts: at(written!.timeZone, b.on, b.from), ends: at(written!.timeZone, b.on, b.to) }));
      for (const { by, event, state } of this.all.events.values()) {
        const answer = state.answers.find((a) => a.address.toLowerCase() === address.toLowerCase())?.answer;
        if (!state.eventId || state.cancelled || answer === 'declined' || (by !== address && !answer)) continue;
        busy.push({ status: by === address || answer === 'accepted' ? 'busy' : 'tentative', starts: event.starts, ends: event.ends });
      }
      return { address, read: true, busy: busy.filter((b) => inside(b.starts, b.ends)).sort((a, b) => a.starts.getTime() - b.starts.getTime()) };
    });
  }

  async ownHours(): Promise<OwnHours | null> {
    this.called('ownHours');
    const own = this.all.data.calendars?.[this.address.toLowerCase()];
    return own?.hours ? { timeZone: own.timeZone, ...own.hours } : null;
  }

  async createEvent(event: NewEvent, key: string): Promise<EventState> {
    this.called('createEvent', event, key);
    const before = [...this.all.events.values()].find((e) => e.key === key && e.by === this.address);
    if (before) return copy(before.state);
    const state = {
      starts: event.starts,
      ends: event.ends,
      cancelled: false,
      // The link holds what the meeting is called, which is how its written record is found again.
      joinUrl: event.where.online ? `${HOST}${key}/${Buffer.from(event.subject).toString('base64url')}` : null,
      answers: event.people.map((p) => ({ address: p.address, answer: 'none' as const })),
    };
    const eventId = nameOf(key, state);
    this.all.events.set(eventId, { key, by: this.address, event, state: { ...state, eventId } });
    return copy({ ...state, eventId });
  }

  async readEvent(eventId: string): Promise<EventState> {
    this.called('readEvent', eventId);
    const held = this.all.events.get(eventId);
    const state = held ? held.state : asBooked(eventId);
    if (!state?.eventId) throw new CalendarError('not_found');
    return copy(state);
  }

  /** The stand-in names a meeting by its join link. */
  async findOnlineMeeting(joinUrl: string): Promise<OnlineMeeting> {
    this.called('findOnlineMeeting', joinUrl);
    if (!joinUrl.startsWith(HOST)) throw new CalendarError('not_found');
    return { meetingId: joinUrl };
  }

  async setMeetingOptions(meetingId: string, options: MeetingOptions): Promise<{ startsItself: boolean }> {
    this.called('setMeetingOptions', meetingId, options);
    return { startsItself: false };
  }

  private record(meetingId: string): WrittenRecord {
    const subject = Buffer.from(meetingId.split('/').at(-1) ?? '', 'base64url').toString('utf8');
    return this.all.data.records?.[subject] ?? {};
  }

  async listTranscripts(meetingId: string): Promise<TranscriptRef[]> {
    this.called('listTranscripts', meetingId);
    return (this.record(meetingId).transcripts ?? []).map(({ transcriptId, madeAt }) => ({ transcriptId, madeAt }));
  }

  async readTranscript(meetingId: string, transcriptId: string): Promise<Transcript> {
    this.called('readTranscript', meetingId, transcriptId);
    const found = this.record(meetingId).transcripts?.find((t) => t.transcriptId === transcriptId);
    if (!found) throw new CalendarError('not_found');
    return found.transcript;
  }

  async listRecordings(meetingId: string): Promise<RecordingRef[]> {
    this.called('listRecordings', meetingId);
    return (this.record(meetingId).recordings ?? []).map(({ recordingId, madeAt }) => ({ recordingId, madeAt }));
  }

  async readRecording(meetingId: string, recordingId: string): Promise<Recording> {
    this.called('readRecording', meetingId, recordingId);
    const found = this.record(meetingId).recordings?.find((r) => r.recordingId === recordingId);
    if (!found) throw new CalendarError('not_found');
    return { type: found.type, size: found.bytes.byteLength, bytes: new Blob([found.bytes as Uint8Array<ArrayBuffer>]).stream() };
  }
}
