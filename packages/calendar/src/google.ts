/**
 * Google Calendar and Google Meet, as the person who connected them. Every address, limit and word below is from Google's own
 * pages and its published description of the interfaces, each named with the day it was read in docs/research/teams-and-calendars.md.
 */
import { createHash } from 'node:crypto';
import { dayStartIn } from '@almodeer/domain';
import type { BusyBlock, Calendar, EventState, FreeBusy, InvitationAnswer, MeetingOptions, NewEvent, OnlineMeeting, OwnHours, Recording, RecordingRef, Transcript, TranscriptRef } from './calendar';
import { CalendarError } from './errors';
import { Asker, instant, parts, spans, type Access, type Explain } from './http';
import { tidy } from './microsoft';

export interface GoogleRoots {
  calendar: string;
  meet: string;
  drive: string;
}
export const GOOGLE: GoogleRoots = { calendar: 'https://www.googleapis.com/calendar/v3', meet: 'https://meet.googleapis.com/v2', drive: 'https://www.googleapis.com/drive/v3' };

const CALENDARS = 50;
const DAYS = 56;
/** Turning transcription on for a meeting, and nothing else of it. */
const TRANSCRIBED = 'config.artifactConfig.transcriptionConfig.autoTranscriptionGeneration';

interface GoogleTime {
  dateTime?: string;
  /** A whole day, which a person can make of any event. */
  date?: string;
  timeZone?: string;
}
interface GoogleEvent {
  id?: string;
  status?: string;
  start?: GoogleTime;
  end?: GoogleTime;
  hangoutLink?: string;
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
  attendees?: { email?: string; self?: boolean; responseStatus?: string }[];
}
interface MeetFile {
  name?: string;
  startTime?: string;
  endTime?: string;
  state?: string;
  driveDestination?: { file?: string };
}
interface Entry {
  participant?: string;
  text?: string;
  languageCode?: string;
  startTime?: string;
  endTime?: string;
}
interface Participant {
  name?: string;
  signedinUser?: { displayName?: string };
  anonymousUser?: { displayName?: string };
  phoneUser?: { displayName?: string };
}

/** Calendar names a failure in `errors[].reason`, Meet and Drive in `status` and `details[].reason`. */
const explain: Explain = (status, body) => {
  const error = (body as { error?: { status?: string; errors?: { reason?: string }[]; details?: { reason?: string }[] } } | null)?.error;
  const said = [error?.status, ...(error?.errors ?? []).map((e) => e.reason), ...(error?.details ?? []).map((d) => d.reason)];
  const any = (...words: string[]) => words.some((word) => said.includes(word));
  if (status === 429 || any('rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded', 'RESOURCE_EXHAUSTED', 'RATE_LIMIT_EXCEEDED')) return 'throttled';
  if (any('insufficientPermissions', 'ACCESS_TOKEN_SCOPE_INSUFFICIENT')) return 'consent_needed';
  return null;
};

const ANSWER: Record<string, InvitationAnswer> = { accepted: 'accepted', tentative: 'tentative', declined: 'declined' };
const MEET = /^https:\/\/meet\.google\.com\/([a-z]+(?:-[a-z]+)+)(?:[/?#]|$)/;
/** What Google calls its own things, before one goes into an address. */
const SPACE = /^spaces\/[\w-]+$/;
const KEPT = { transcripts: /^conferenceRecords\/[\w-]+\/transcripts\/[\w-]+$/, recordings: /^conferenceRecords\/[\w-]+\/recordings\/[\w-]+$/ };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Google reads a description as a page where it holds a tag. What people wrote is never one. */
const words = (text: string) => text.replace(/<(?=[a-z/!?])/gi, '‹');

/** Google takes an event's name from whoever makes it: letters a to v and digits. The same booking has the same name. */
const nameOf = (key: string) => createHash('sha256').update(key).digest('hex');

export class GoogleCalendar implements Calendar {
  readonly provider = 'google';
  private readonly google: Asker;
  private readonly event = (rest = '') => `${this.roots.calendar}/calendars/primary/events${rest}`;

  constructor(
    access: Access,
    readonly address: string,
    private readonly roots: GoogleRoots = GOOGLE,
  ) {
    this.google = new Asker(access, explain);
  }

  async freeBusy({ addresses, from, to }: { addresses: string[]; from: Date; to: Date }): Promise<FreeBusy[]> {
    const found = new Map<string, BusyBlock[] | null>();
    for (const some of parts(addresses, CALENDARS)) {
      for (const span of spans(from, to, DAYS)) {
        const { calendars = {} } = await this.google.read<{ calendars?: Record<string, { busy?: { start?: string; end?: string }[]; errors?: unknown[] }> }>(`${this.roots.calendar}/freeBusy`, {
          method: 'POST',
          json: { timeMin: span.from.toISOString(), timeMax: span.to.toISOString(), items: some.map((id) => ({ id })) },
        });
        for (const [id, { busy = [], errors = [] }] of Object.entries(calendars)) {
          const before = found.get(id.toLowerCase());
          const read = busy.map((b): BusyBlock => ({ status: 'busy', starts: instant(b.start), ends: instant(b.end) }));
          found.set(id.toLowerCase(), errors.length || before === null ? null : [...(before ?? []), ...read]);
        }
      }
    }
    return addresses.map((address) => {
      const busy = found.get(address.toLowerCase());
      return busy ? { address, read: true, busy: tidy(busy) } : { address, read: false };
    });
  }

  /** Google keeps working hours, and has no way for an app to read them. */
  async ownHours(): Promise<OwnHours | null> {
    return null;
  }

  async createEvent(event: NewEvent, key: string): Promise<EventState> {
    const id = nameOf(key);
    const made = {
      id,
      summary: event.subject,
      description: words(event.body),
      start: { dateTime: event.starts.toISOString(), timeZone: event.timeZone },
      end: { dateTime: event.ends.toISOString(), timeZone: event.timeZone },
      attendees: event.people.map((p) => ({ email: p.address, displayName: p.name, optional: !p.required })),
      ...(event.where.online ? { conferenceData: { createRequest: { requestId: id, conferenceSolutionKey: { type: 'hangoutsMeet' } } } } : { location: event.where.place }),
    };
    try {
      return this.state(await this.google.read<GoogleEvent>(this.event('?conferenceDataVersion=1&sendUpdates=all'), { method: 'POST', json: made }));
    } catch (error) {
      // The name is taken: this very booking was made before, and its answer never came.
      if (error instanceof CalendarError && error.status === 409) return this.readEvent(id);
      throw error;
    }
  }

  async readEvent(eventId: string): Promise<EventState> {
    return this.state(await this.google.read<GoogleEvent>(this.event(`/${encodeURIComponent(eventId)}`)));
  }

  private state(event: GoogleEvent): EventState {
    if (!event.id) throw new CalendarError('provider_error');
    return {
      eventId: event.id,
      starts: when(event.start),
      ends: when(event.end),
      cancelled: event.status === 'cancelled',
      joinUrl: event.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video')?.uri ?? event.hangoutLink ?? null,
      answers: (event.attendees ?? []).filter((a) => a.email && !a.self && !same(a.email, this.address)).map((a) => ({ address: a.email!, answer: ANSWER[a.responseStatus ?? ''] ?? 'none' })),
    };
  }

  /** Every page of a list of Meet's. */
  private async every<T>(path: string, of: string, most: number): Promise<T[]> {
    const found: T[] = [];
    let next = '';
    do {
      const page: Record<string, unknown> = await this.google.read(`${this.roots.meet}/${path}${path.includes('?') ? '&' : '?'}pageSize=${most}${next && `&pageToken=${encodeURIComponent(next)}`}`);
      found.push(...((page[of] as T[] | undefined) ?? []));
      next = typeof page['nextPageToken'] === 'string' ? page['nextPageToken'] : '';
    } while (next);
    return found;
  }

  async findOnlineMeeting(joinUrl: string): Promise<OnlineMeeting> {
    const code = MEET.exec(joinUrl)?.[1];
    if (!code) throw new CalendarError('not_found');
    const { name } = await this.google.read<{ name?: string }>(`${this.roots.meet}/spaces/${code}`);
    if (!name || !SPACE.test(name)) throw new CalendarError('provider_error');
    return { meetingId: name };
  }

  /** Meet starts the transcript by itself as soon as somebody joins who may have one made. It is told no language: its people choose that in Meet. */
  async setMeetingOptions(meetingId: string, { transcription }: MeetingOptions): Promise<{ startsItself: boolean }> {
    if (!SPACE.test(meetingId)) throw new CalendarError('not_found');
    const autoTranscriptionGeneration = transcription ? 'ON' : 'OFF';
    await this.google.ask(`${this.roots.meet}/${meetingId}?updateMask=${TRANSCRIBED}`, { method: 'PATCH', json: { config: { artifactConfig: { transcriptionConfig: { autoTranscriptionGeneration } } } } });
    return { startsItself: transcription };
  }

  /** A meeting that people left and came back to is several conferences, each with its own. */
  private async files(meetingId: string, kind: 'transcripts' | 'recordings'): Promise<{ id: string; madeAt: Date }[]> {
    if (!SPACE.test(meetingId)) throw new CalendarError('not_found');
    const found: { id: string; madeAt: Date }[] = [];
    for (const { name } of await this.every<{ name?: string }>(`conferenceRecords?filter=${encodeURIComponent(`space.name = "${meetingId}"`)}`, 'conferenceRecords', 100)) {
      if (!name || !/^conferenceRecords\/[\w-]+$/.test(name)) continue;
      for (const file of await this.every<MeetFile>(`${name}/${kind}`, kind, 100)) {
        // One that is still being made is listed once it is there to read.
        if (file.name && KEPT[kind].test(file.name) && file.state === 'FILE_GENERATED') found.push({ id: file.name, madeAt: instant(file.endTime ?? file.startTime) });
      }
    }
    return found.sort((a, b) => a.madeAt.getTime() - b.madeAt.getTime());
  }

  async listTranscripts(meetingId: string): Promise<TranscriptRef[]> {
    return (await this.files(meetingId, 'transcripts')).map(({ id, madeAt }) => ({ transcriptId: id, madeAt }));
  }

  async readTranscript(_meetingId: string, transcriptId: string): Promise<Transcript> {
    if (!KEPT.transcripts.test(transcriptId)) throw new CalendarError('not_found');
    const { startTime } = await this.google.read<MeetFile>(`${this.roots.meet}/${transcriptId}`);
    const begins = instant(startTime).getTime();
    const people = await this.every<Participant>(`${transcriptId.split('/').slice(0, 2).join('/')}/participants`, 'participants', 250);
    const names = new Map(people.map((p) => [p.name, (p.signedinUser ?? p.anonymousUser ?? p.phoneUser)?.displayName ?? null]));
    const entries = await this.every<Entry>(`${transcriptId}/entries`, 'transcriptEntries', 100);
    return {
      lines: entries
        .filter((e) => e.text?.trim())
        .map((e) => ({
          from: instant(e.startTime).getTime() - begins,
          to: instant(e.endTime ?? e.startTime).getTime() - begins,
          speaker: names.get(e.participant) ?? null,
          text: e.text!.trim(),
          language: e.languageCode ?? null,
        })),
    };
  }

  async listRecordings(meetingId: string): Promise<RecordingRef[]> {
    return (await this.files(meetingId, 'recordings')).map(({ id, madeAt }) => ({ recordingId: id, madeAt }));
  }

  /** Meet keeps a recording in the organiser's Drive. */
  async readRecording(_meetingId: string, recordingId: string): Promise<Recording> {
    if (!KEPT.recordings.test(recordingId)) throw new CalendarError('not_found');
    const { driveDestination } = await this.google.read<MeetFile>(`${this.roots.meet}/${recordingId}`);
    if (!driveDestination?.file) throw new CalendarError('not_found');
    const answer = await this.google.ask(`${this.roots.drive}/files/${encodeURIComponent(driveDestination.file)}?alt=media`, { headers: { accept: '*/*' }, file: true });
    if (!answer.body) throw new CalendarError('provider_error');
    const size = Number(answer.headers.get('content-length'));
    return { type: answer.headers.get('content-type') ?? 'video/mp4', size: size > 0 ? size : null, bytes: answer.body };
  }
}

const when = (time: GoogleTime | undefined): Date => (time?.date ? dayStartIn(time.timeZone ?? 'UTC', time.date) : instant(time?.dateTime));
