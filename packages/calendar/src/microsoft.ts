/**
 * Microsoft 365, through Microsoft Graph, as the person who connected it. Every address, limit and word below is from Microsoft's
 * own pages, each named with the day it was read in docs/research/teams-and-calendars.md.
 */
import type { BusyBlock, BusyStatus, Calendar, EventState, FreeBusy, InvitationAnswer, MeetingOptions, NewEvent, OnlineMeeting, OwnHours, Recording, RecordingRef, Transcript, TranscriptRef } from './calendar';
import { CalendarError } from './errors';
import { Asker, instant, parts, spans, type Access, type Ask, type Explain } from './http';
import { readVtt } from './vtt';
import { clockIn, ianaZone, windowsZone } from './zones';

export const GRAPH = 'https://graph.microsoft.com/v1.0';

/** getSchedule takes 20 addresses and less than 62 days at once. */
const ADDRESSES = 20;
const DAYS = 56;
const SHORTEST_MS = 3_600_000;
/** More than a thousand entries in one slot: the time asked for is halved and asked again. */
const TOO_MANY = '5006';
const UNATTRIBUTED = 'application/vnd.microsoft.graph.transcript+text';
/** Times come back in UTC, and an event keeps its name when it is moved to another folder. */
const PREFER = { prefer: 'outlook.timezone="UTC", IdType="ImmutableId"' };
const EVENT = 'id,start,end,isCancelled,isOnlineMeeting,onlineMeeting,attendees,transactionId';

interface GraphTime {
  dateTime?: string | null;
  timeZone?: string | null;
}
interface GraphSchedule {
  scheduleId?: string;
  error?: unknown;
  scheduleItems?: { status?: string; start?: GraphTime; end?: GraphTime }[] | null;
  workingHours?: { daysOfWeek?: string[]; startTime?: string; endTime?: string; timeZone?: { name?: string } } | null;
}
interface GraphEvent {
  id?: string;
  start?: GraphTime;
  end?: GraphTime;
  isCancelled?: boolean;
  onlineMeeting?: { joinUrl?: string | null } | null;
  attendees?: { emailAddress?: { address?: string }; status?: { response?: string } }[];
  transactionId?: string | null;
  showAs?: string;
}
interface GraphFile {
  id?: string;
  createdDateTime?: string;
}
interface GraphList<T> {
  value?: T[];
  '@odata.nextLink'?: string;
}

/** More in one calendar than Graph answers with at once. */
class TooMuch extends Error {}

interface GraphError {
  code?: unknown;
  responseCode?: unknown;
  innerError?: GraphError;
  innererror?: GraphError;
}

/** Graph puts its own name of a failure in `code`, and a closer one inside it. A single calendar's is in `responseCode`. */
function names(body: unknown): string[] {
  const found: string[] = [];
  for (let at = (body as { error?: GraphError } | null)?.error; at && typeof at === 'object'; at = at.innerError ?? at.innererror) found.push(String(at.code ?? at.responseCode));
  return found;
}

const explain: Explain = (status, body) => {
  const said = names(body);
  if (said.includes(TOO_MANY)) throw new TooMuch();
  if (said.includes('GraphAccessToTranscriptsDisabled')) return 'transcripts_blocked';
  if (status === 429 || said.includes('TooManyRequests') || said.includes('ApplicationThrottled')) return 'throttled';
  return null;
};

/** A busy time that Outlook calls something new is still a time that isn't free. */
const BUSY: Record<string, BusyStatus | null> = { free: null, workingElsewhere: null, tentative: 'tentative', oof: 'away' };
const ANSWER: Record<string, InvitationAnswer> = { accepted: 'accepted', tentativelyAccepted: 'tentative', declined: 'declined' };
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** `2027-03-14T06:00:00.0000000` in UTC, as asked for. */
function utc(time: GraphTime | undefined): Date {
  if (!time?.dateTime || (time.timeZone && time.timeZone !== 'UTC')) throw new CalendarError('provider_error');
  return instant(`${time.dateTime.slice(0, 23).replace(/\.$/, '')}Z`);
}

const inUtc = (at: Date) => ({ dateTime: at.toISOString().slice(0, 19), timeZone: 'UTC' });
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export interface MicrosoftAccount {
  address: string;
  /** An Outlook.com or Hotmail account: it reads nobody else's free times and makes no Teams meetings. */
  personal: boolean;
}

export class MicrosoftCalendar implements Calendar {
  readonly provider = 'microsoft';
  readonly address: string;
  private readonly graph: Asker;

  constructor(
    access: Access,
    private readonly account: MicrosoftAccount,
    private readonly root = GRAPH,
  ) {
    this.address = account.address;
    this.graph = new Asker(access, explain);
  }

  private at = (path: string) => `${this.root}${path}`;

  /** Every page of a list. The next page is asked for only from Graph itself. */
  private async every<T>(path: string, ask?: Ask): Promise<T[]> {
    const found: T[] = [];
    for (let url: string | undefined = this.at(path); url; ) {
      const page: GraphList<T> = await this.graph.read(url, ask);
      found.push(...(page.value ?? []));
      const next = page['@odata.nextLink'];
      if (next && !next.startsWith(`${this.root}/`)) throw new CalendarError('provider_error');
      url = next;
    }
    return found;
  }

  private async schedules(addresses: string[], from: Date, to: Date): Promise<GraphSchedule[]> {
    const ask = { method: 'POST' as const, headers: PREFER, json: { schedules: addresses, startTime: inUtc(from), endTime: inUtc(to), availabilityViewInterval: 60 } };
    const found = await this.graph.read<GraphList<GraphSchedule>>(this.at('/me/calendar/getSchedule'), ask).then(
      (answer) => answer.value ?? [],
      (error: unknown) => {
        if (error instanceof TooMuch) return addresses.map((scheduleId): GraphSchedule => ({ scheduleId, error: { code: TOO_MANY } }));
        throw error;
      },
    );
    const full = found.filter((s) => s.scheduleId && names(s).includes(TOO_MANY)).map((s) => s.scheduleId!);
    const length = to.getTime() - from.getTime();
    if (!full.length || length <= SHORTEST_MS) return found;
    const middle = new Date(from.getTime() + Math.ceil(length / 2 / SHORTEST_MS) * SHORTEST_MS);
    return [...found.filter((s) => !full.includes(s.scheduleId ?? '')), ...(await this.schedules(full, from, middle)), ...(await this.schedules(full, middle, to))];
  }

  /** What the person's own calendar holds, where getSchedule isn't offered to their account. */
  private async own(from: Date, to: Date): Promise<BusyBlock[]> {
    const held = await this.every<GraphEvent>(
      `/me/calendarView?startDateTime=${from.toISOString()}&endDateTime=${to.toISOString()}&$select=start,end,showAs,isCancelled&$top=100`,
      { headers: PREFER },
    );
    return blocks(held.filter((e) => !e.isCancelled).map((e) => ({ status: e.showAs, start: e.start, end: e.end })));
  }

  async freeBusy({ addresses, from, to }: { addresses: string[]; from: Date; to: Date }): Promise<FreeBusy[]> {
    if (this.account.personal) {
      const own = addresses.some((a) => same(a, this.address)) ? await this.own(from, to) : [];
      return addresses.map((address) => (same(address, this.address) ? { address, read: true, busy: own } : { address, read: false }));
    }
    const found = new Map<string, BusyBlock[] | null>();
    for (const some of parts(addresses, ADDRESSES)) {
      for (const span of spans(from, to, DAYS)) {
        for (const schedule of await this.schedules(some, span.from, span.to)) {
          const key = schedule.scheduleId?.toLowerCase();
          if (!key) continue;
          const before = found.get(key);
          found.set(key, schedule.error || before === null ? null : [...(before ?? []), ...blocks(schedule.scheduleItems ?? [])]);
        }
      }
    }
    return addresses.map((address) => {
      const busy = found.get(address.toLowerCase());
      return busy ? { address, read: true, busy: tidy(busy) } : { address, read: false };
    });
  }

  async ownHours(): Promise<OwnHours | null> {
    if (this.account.personal) return null;
    const now = new Date();
    const [own] = await this.schedules([this.address], now, new Date(now.getTime() + SHORTEST_MS));
    const hours = own?.workingHours;
    const timeZone = ianaZone(hours?.timeZone?.name ?? '');
    const days = (hours?.daysOfWeek ?? []).map((d) => WEEK.indexOf(d.toLowerCase())).filter((d) => d >= 0).sort();
    if (!timeZone || !days.length || !hours?.startTime || !hours.endTime) return null;
    return { timeZone, days, from: hours.startTime.slice(0, 5), to: hours.endTime.slice(0, 5) };
  }

  async createEvent(event: NewEvent, key: string): Promise<EventState> {
    if (event.where.online) {
      const offered = this.account.personal ? null : await this.graph.read<{ allowedOnlineMeetingProviders?: string[] }>(this.at('/me/calendar?$select=allowedOnlineMeetingProviders'));
      if (!offered?.allowedOnlineMeetingProviders?.includes('teamsForBusiness')) throw new CalendarError('online_not_allowed');
    }
    const zone = windowsZone(event.timeZone);
    const time = (at: Date) => (zone ? { dateTime: clockIn(event.timeZone, at), timeZone: zone } : inUtc(at));
    const made = {
      subject: event.subject,
      body: { contentType: 'text', content: event.body },
      start: time(event.starts),
      end: time(event.ends),
      attendees: event.people.map((p) => ({ emailAddress: { address: p.address, name: p.name }, type: p.required ? 'required' : 'optional' })),
      ...(event.where.online ? { isOnlineMeeting: true, onlineMeetingProvider: 'teamsForBusiness' } : { location: { displayName: event.where.place } }),
      transactionId: key,
    };
    try {
      return this.state(await this.graph.read<GraphEvent>(this.at('/me/events'), { method: 'POST', headers: PREFER, json: made }));
    } catch (error) {
      // Microsoft doesn't say what it answers to the same transaction again. Where it is turned down, the event made before is found by it.
      if (!(error instanceof CalendarError && error.status === 409)) throw error;
      const held = await this.every<GraphEvent>(`/me/calendarView?startDateTime=${event.starts.toISOString()}&endDateTime=${event.ends.toISOString()}&$select=${EVENT}&$top=100`, { headers: PREFER });
      const before = held.find((e) => e.transactionId === key);
      if (!before) throw error;
      return this.state(before);
    }
  }

  async readEvent(eventId: string): Promise<EventState> {
    return this.state(await this.graph.read<GraphEvent>(this.at(`/me/events/${encodeURIComponent(eventId)}?$select=${EVENT}`), { headers: PREFER }));
  }

  private state(event: GraphEvent): EventState {
    if (!event.id) throw new CalendarError('provider_error');
    return {
      eventId: event.id,
      starts: utc(event.start),
      ends: utc(event.end),
      cancelled: event.isCancelled ?? false,
      joinUrl: event.onlineMeeting?.joinUrl ?? null,
      answers: (event.attendees ?? [])
        .filter((a) => a.emailAddress?.address && !same(a.emailAddress.address, this.address))
        .map((a) => ({ address: a.emailAddress!.address!, answer: ANSWER[a.status?.response ?? ''] ?? 'none' })),
    };
  }

  async findOnlineMeeting(joinUrl: string): Promise<OnlineMeeting> {
    const filter = encodeURIComponent(`JoinWebUrl eq '${joinUrl.replaceAll("'", "''")}'`);
    const [meeting] = (await this.graph.read<GraphList<{ id?: string }>>(this.at(`/me/onlineMeetings?$filter=${filter}`))).value ?? [];
    if (!meeting?.id) throw new CalendarError('not_found');
    return { meetingId: meeting.id };
  }

  private meeting = (meetingId: string, rest = '') => this.at(`/me/onlineMeetings/${encodeURIComponent(meetingId)}${rest}`);

  /** Lets it be transcribed, in the language that will mostly be spoken. Graph has nothing that starts a transcript by itself. */
  async setMeetingOptions(meetingId: string, { transcription, language }: MeetingOptions): Promise<{ startsItself: boolean }> {
    await this.graph.ask(this.meeting(meetingId), { method: 'PATCH', json: { allowTranscription: transcription, ...(language ? { meetingSpokenLanguageTag: language } : {}) } });
    return { startsItself: false };
  }

  private async files(meetingId: string, kind: 'transcripts' | 'recordings'): Promise<{ id: string; madeAt: Date }[]> {
    const held = await this.every<GraphFile>(`/me/onlineMeetings/${encodeURIComponent(meetingId)}/${kind}`);
    return held.filter((f) => f.id).map((f) => ({ id: f.id!, madeAt: instant(f.createdDateTime) })).sort((a, b) => a.madeAt.getTime() - b.madeAt.getTime());
  }

  async listTranscripts(meetingId: string): Promise<TranscriptRef[]> {
    return (await this.files(meetingId, 'transcripts')).map(({ id, madeAt }) => ({ transcriptId: id, madeAt }));
  }

  /** Each thing said, with its speaker and language. An organisation that lets no app have the speakers still gives the words. */
  async readTranscript(meetingId: string, transcriptId: string): Promise<Transcript> {
    const one = this.meeting(meetingId, `/transcripts/${encodeURIComponent(transcriptId)}`);
    const read = async (path: string, accept: string) => readVtt(await (await this.graph.ask(`${one}${path}`, { headers: { accept } })).text());
    try {
      return { lines: await read('/metadataContent', 'text/vtt') };
    } catch (error) {
      // A 403 with the speakers kept back. Were the permission what is missing, this asks once more and is told so again.
      if (!(error instanceof CalendarError && error.status === 403 && error.code === 'consent_needed')) throw error;
      return { lines: await read('/content', UNATTRIBUTED) };
    }
  }

  async listRecordings(meetingId: string): Promise<RecordingRef[]> {
    return (await this.files(meetingId, 'recordings')).map(({ id, madeAt }) => ({ recordingId: id, madeAt }));
  }

  async readRecording(meetingId: string, recordingId: string): Promise<Recording> {
    const answer = await this.graph.ask(this.meeting(meetingId, `/recordings/${encodeURIComponent(recordingId)}/content`), { headers: { accept: '*/*' }, file: true });
    if (!answer.body) throw new CalendarError('provider_error');
    const size = Number(answer.headers.get('content-length'));
    return { type: answer.headers.get('content-type') ?? 'video/mp4', size: size > 0 ? size : null, bytes: answer.body };
  }
}

function blocks(items: { status?: string; start?: GraphTime; end?: GraphTime }[]): BusyBlock[] {
  return items.flatMap(({ status, start, end }) => {
    const as = status && status in BUSY ? BUSY[status]! : 'busy';
    return as ? [{ status: as, starts: utc(start), ends: utc(end) }] : [];
  });
}

/** In order, each once: a time that lies over two of the parts asked for comes back with both. */
export function tidy(busy: BusyBlock[]): BusyBlock[] {
  const once = new Map(busy.map((b) => [`${b.starts.getTime()} ${b.ends.getTime()} ${b.status}`, b]));
  return [...once.values()].sort((a, b) => a.starts.getTime() - b.starts.getTime() || a.ends.getTime() - b.ends.getTime());
}
