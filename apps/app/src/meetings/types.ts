/**
 * What the pages of meetings and of connected accounts read, as plain data (docs/meetings-and-minutes.md sections 0 and 3 to 9).
 * A time is an instant in UTC, "2027-03-18T05:00:00Z", and every page writes it in the project's own time zone. A day is
 * "2027-03-18" in that zone, and a time of day "08:00". Every sentence is made in the app, in both languages, so a reason is
 * given as what it says and never as words.
 */

/** Whose side somebody is on. */
export type MeetingSide = 'internal' | 'sponsor' | 'client' | 'vendor' | 'partner';

/** Somebody who can be asked to a meeting, or was. */
export interface MeetingPerson {
  /** In a proposal and a meeting it is the invitee's own; where people are picked, the person's on the project. */
  id: string;
  name: string;
  side: MeetingSide;
  /** The company they are of, where they are on the project. */
  party: string | null;
  /** The reader. */
  me: boolean;
}

/** Somebody the reader can pick: everyone on the project whom they can see. */
export interface MeetingCandidate extends MeetingPerson {
  roleTitle: string | null;
  /** They answer in Almodeer; otherwise through a link of their own. */
  hasAccount: boolean;
  /** Where their invitation goes. Without one, they are told of the time by the person who proposes. */
  email: string | null;
}

export type MeetingWhere = 'online' | 'in_person';
export type CalendarProvider = 'microsoft' | 'google';

/* ---------------------------------------------------------------- the page of all meetings */

export interface MeetingsHome {
  /** The project's day, and the time zone that every time is written in: "Asia/Riyadh". */
  today: string;
  /** The server's clock, which stands still with the day in the demo. */
  now: string;
  zone: string;
  /** The organisation's working week, which the days ahead are drawn in. 0 is Sunday. */
  week: { days: number[]; from: string; to: string };
  /** Whether the reader may propose one: everybody on the project but its observers, while it isn't archived. */
  proposes: boolean;
  /** What is still to come and what is on now, the soonest first. */
  coming: MeetingLine[];
  /** What is being arranged: neither booked nor cancelled, whatever waits for the reader first. */
  arranging: ProposalLine[];
  /** What has been, the last one first. */
  past: MeetingLine[];
}

export interface MeetingLine {
  id: string;
  purpose: string;
  startsAt: string;
  endsAt: string;
  where: MeetingWhere;
  place: string | null;
  joinUrl: string | null;
  provider: CalendarProvider | null;
  status: 'scheduled' | 'held' | 'cancelled';
  /** The reader is one of those who come. A manager sees the others' too. */
  mine: boolean;
  people: MeetingPerson[];
}

export interface ProposalLine {
  id: string;
  purpose: string;
  minutes: number;
  state: ProposalState;
  /** What the reader can do about it now. */
  asks: 'answer' | 'book' | 'again' | null;
  proposedBy: MeetingPerson;
  /** The times on offer now. They stand on the days ahead as what isn't booked yet. */
  offers: { id: string; startsAt: string; endsAt: string }[];
  /** The time that suits everybody who is needed. */
  agreed: string | null;
  /** Who is needed and hasn't answered every time. Only for whoever may see the answers; for anybody else how many they are. */
  waitsFor: MeetingPerson[] | number;
}

/* ---------------------------------------------------------------- one proposal */

/**
 * `finding`: the times are being looked for. `collecting`: answers come in. `agreed`: one time suits everybody who is needed.
 * `refused`: everybody needed has answered, and no time suits them all. `no_slot`: no time is left in the days given.
 * `booking`: it was confirmed and is on its way to the calendar; `failed`: it never got there.
 */
export type ProposalState = 'finding' | 'collecting' | 'agreed' | 'refused' | 'no_slot' | 'booking' | 'failed' | 'booked' | 'cancelled';

export interface ProposalPage {
  today: string;
  zone: string;
  id: string;
  purpose: string;
  minutes: number;
  /** The first and the last day it may be on. */
  from: string;
  to: string;
  where: MeetingWhere;
  place: string | null;
  state: ProposalState;
  round: number;
  proposedBy: MeetingPerson;
  /** The reader proposed it, so the booking is theirs. */
  mine: boolean;
  /** The reader sees every answer and who is in the way: whoever proposed it, and the managers. */
  seesAnswers: boolean;
  /** The reader's own place among those who are asked. */
  asked: { inviteeId: string; needed: boolean } | null;
  invitees: Invitee[];
  offers: Offer[];
  /** The times of earlier rounds and who couldn't make them; for whoever sees the answers. */
  earlier: Offer[];
  /** The offer that suits everybody who is needed, or the best of several. */
  agreed: string | null;
  /** Where the booking goes: the account of whoever proposed it, or nothing while none is connected. */
  calendar: { provider: CalendarProvider; address: string; meets: boolean } | null;
  booking: { state: 'on_its_way' | 'failed'; error: CalendarError | null } | null;
  /** The meeting it became. */
  meetingId: string | null;
  /** With `no_slot`: who ruled out most of the days, and by what; then what would open it up again, with how many times each gives. */
  stuck: Stuck | null;
}

export interface Invitee extends MeetingPerson {
  needed: boolean;
  hasAccount: boolean;
  email: string | null;
  /** Whether their calendar was read for these times. */
  read: boolean;
  /** The link of somebody without an account. Its address is shown once, when it is made. */
  link: { state: 'none' | 'live' | 'ended' | 'stopped'; endsOn: string | null; sentOn: string | null } | null;
}

export type Suits = 'suits' | 'does_not_suit';

export interface Offer {
  id: string;
  round: number;
  position: number;
  startsAt: string;
  endsAt: string;
  /** By the invitee's id. The reader's own alone, unless they see every answer. */
  answers: Record<string, Suits>;
  /** Why it was offered. Null for whoever sees only the times. */
  why: OfferReason | null;
}

/** Facts that the time was ranked by. Each list holds invitees' ids. */
export interface OfferReason {
  /** Needed, and no calendar of theirs was read: their answer is awaited. */
  unread: string[];
  /** Needed, with something in their calendar that isn't settled yet. */
  tentative: string[];
  /** Optional and busy then, or outside the hours they work. */
  busy: string[];
  outside: string[];
  /** Why no earlier time of that day was offered, or null where this is the earliest that fits. */
  earlier: { because: 'tentative' | 'busy' | 'outside'; who: string } | null;
}

export interface Stuck {
  by: { inviteeId: string; because: 'busy' | 'outside' | 'answered' }[];
  ways: ({ is: 'further'; to: string; gives: number | null } | { is: 'shorter'; minutes: number; gives: number | null } | { is: 'optional'; inviteeId: string; gives: number | null })[];
}

/** What a calendar answers with when it doesn't do as asked (docs/meetings-and-minutes.md section 8.2). */
export type CalendarError = 'not_connected' | 'consent_needed' | 'online_not_allowed' | 'throttled' | 'not_found' | 'provider_error';

/* ---------------------------------------------------------------- proposing one */

export interface ProposeInput {
  projectId: string;
  purpose: string;
  /** The people on the project, by their id there. The reader is always needed, and is left out. */
  people: { personId: string; needed: boolean }[];
  /** People who aren't on the project. */
  others: { name: string; email: string; needed: boolean }[];
  minutes: number;
  from: string;
  to: string;
  where: MeetingWhere;
  place: string | null;
}

/** What the panel opens with. */
export interface ProposeStart {
  today: string;
  zone: string;
  week: MeetingsHome['week'];
  holidays: string[];
  people: MeetingCandidate[];
  /** The reader's own calendar: whose free times are read, and where the meeting is booked. */
  calendar: { provider: CalendarProvider; address: string; meets: boolean } | null;
  /** The calendars that whoever hosts Almodeer has set up, so that a person can connect one. */
  offers: CalendarProvider[];
}

/* ---------------------------------------------------------------- one meeting */

export type Coming = 'organises' | 'accepted' | 'tentative' | 'declined' | 'no_answer';

export interface MeetingPage extends MeetingLine {
  today: string;
  zone: string;
  organiser: MeetingPerson;
  /** `readAt`: when the answers were last read from the organiser's calendar; null where it stands in no calendar. */
  attendees: (MeetingPerson & { needed: boolean; coming: Coming })[];
  readAt: string | null;
  /** What was done to it in the calendar itself since it was booked. */
  changed: 'moved' | 'cancelled' | null;
  /** The reader's own brief, composed from what they may read; null for whoever isn't invited. */
  brief: AttendeeBrief | null;
  /** For the managers: whom the meeting brief is for. */
  prepare: { href: string; party: string } | null;
}

export interface BriefLine {
  id: string;
  name: string;
  href: string | null;
  who: MeetingPerson | null;
  due: string | null;
  late: number;
}

export interface AttendeeBrief {
  waitingFor: BriefLine[];
  youOwe: BriefLine[];
  /** Null for a client's or a vendor's people, who have no such part. */
  decisions: BriefLine[] | null;
}

/* ---------------------------------------------------------------- the link of somebody without an account */

export interface InvitePage {
  purpose: string;
  minutes: number;
  proposedBy: string;
  /** Whom the link is for. */
  name: string;
  zone: string;
  today: string;
  where: MeetingWhere;
  place: string | null;
  offers: { id: string; startsAt: string; endsAt: string; answer: Suits | null }[];
}

/* ---------------------------------------------------------------- connected accounts and working hours */

export interface ConnectedAccounts {
  /** Every calendar that Almodeer knows, whether or not it was set up by whoever hosts it. */
  accounts: {
    provider: CalendarProvider;
    /** Set up in the settings of this installation. */
    offered: boolean;
    connected: {
      address: string;
      since: string;
      /** `again`: the person has to connect once more before anything can be read. */
      state: 'ok' | 'again';
      /** A personal account reads no colleagues' free times and makes no work meetings online. */
      personal: boolean;
    } | null;
  }[];
}

export interface WorkingWeek {
  zone: string;
  days: number[];
  from: string;
  to: string;
  prayer: PrayerSetting | null;
}

/** The times of prayer are kept free, for so many minutes each. */
export interface PrayerSetting {
  city: string;
  method: string;
  minutes: number;
}

export interface WorkingHours {
  /** What the person set for themselves. */
  own: WorkingWeek | null;
  /** What holds while they haven't, and whose it is. */
  usual: { week: WorkingWeek; of: 'party' | 'organisation'; name: string };
  /** What their own calendar says, where that differs and one is connected. */
  calendar: { provider: CalendarProvider; week: Pick<WorkingWeek, 'zone' | 'days' | 'from' | 'to'> } | null;
  choices: PrayerChoices;
}

export interface PrayerChoices {
  cities: { id: string; name: { en: string; ar: string }; country: string; method: string }[];
  methods: { id: string; name: { en: string; ar: string } }[];
  /** The times of today in the city that is set, for the drawing: "12:05". */
  today: { name: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; at: string }[];
}
