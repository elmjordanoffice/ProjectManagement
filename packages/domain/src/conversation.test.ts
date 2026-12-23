import { describe, expect, it } from 'vitest';
import {
  AddSaidSchema,
  CONVERSATION_LIMITS,
  EditMessageSchema,
  PostMessageSchema,
  RECORD_MARK,
  announcementLastDay,
  announcementOnToday,
  announcementOnTop,
  announcementStands,
  cleanWords,
  draftRefusal,
  editsMessage,
  firstNew,
  isAnnouncementLastDay,
  messageFileKind,
  messageRuns,
  peopleNamed,
  plainWords,
  readsTeamChannel,
  removesMessage,
  saidOnDay,
  speakerOf,
  talkEvent,
  teamChannelMay,
  teamsLink,
  wordsLength,
  type ChannelReader,
  type MessageFacts,
} from './conversation';
import { uuidv7 } from './ids';
import { ORG_ROLES, PROJECT_ROLES } from './roles';

const LAYLA: ChannelReader = { userId: 'u-layla', personId: 'layla', orgRole: 'member', projectRole: 'manager' };
const HANA: ChannelReader = { userId: 'u-hana', personId: 'hana', orgRole: 'member', projectRole: 'co_manager' };
const YOUSEF: ChannelReader = { userId: 'u-yousef', personId: 'yousef', orgRole: 'member', projectRole: 'team' };

const message = (over: Partial<MessageFacts> = {}): MessageFacts => ({
  id: 'm1',
  number: 1,
  replyTo: null,
  authorId: YOUSEF.userId,
  authorPersonId: YOUSEF.personId,
  words: 'Section 5 is half written.',
  origin: 'app',
  said: null,
  onDay: '2027-03-08',
  edited: false,
  removed: null,
  pinned: false,
  announcement: null,
  ...over,
});

describe('who reads and writes the team channel', () => {
  it('the managers and the team members of our organisation, and no one else', () => {
    const readers = [null, ...ORG_ROLES].flatMap((orgRole) =>
      [null, ...PROJECT_ROLES].filter((projectRole) => readsTeamChannel({ orgRole, projectRole })).map((projectRole) => `${orgRole}/${projectRole}`),
    );
    expect(readers).toEqual(
      (['owner', 'admin', 'portfolio_lead', 'member'] as const).flatMap((org) => [`${org}/manager`, `${org}/co_manager`, `${org}/team`]),
    );
  });

  it('a guest never does, whatever their project role; an organisation’s leader not by role alone', () => {
    for (const projectRole of PROJECT_ROLES) expect(readsTeamChannel({ orgRole: 'guest', projectRole })).toBe(false);
    for (const orgRole of ORG_ROLES) expect(readsTeamChannel({ orgRole, projectRole: null })).toBe(false);
  });

  it('every reader writes; the project manager alone announces, changes the channel and removes anyone’s; archived, no one does any of it', () => {
    expect(teamChannelMay(LAYLA, false)).toEqual({ read: true, write: true, run: true });
    expect(teamChannelMay(HANA, false)).toEqual({ read: true, write: true, run: false });
    expect(teamChannelMay(YOUSEF, false)).toEqual({ read: true, write: true, run: false });
    expect(teamChannelMay({ orgRole: 'member', projectRole: 'sponsor' }, false)).toEqual({ read: false, write: false, run: false });
    expect(teamChannelMay({ orgRole: 'guest', projectRole: 'manager' }, false)).toEqual({ read: false, write: false, run: false });
    for (const who of [LAYLA, HANA, YOUSEF]) expect(teamChannelMay(who, true)).toEqual({ read: true, write: false, run: false });
  });
});

describe('editing and removing', () => {
  const said = message({ authorId: HANA.userId, authorPersonId: 'hana', origin: 'added', said: { personId: 'yousef', where: 'teams', on: '2027-03-07' } });

  it('the person who wrote it edits it; no one else does, the project manager included', () => {
    expect([YOUSEF, HANA, LAYLA].map((r) => editsMessage(message(), r, false))).toEqual([true, false, false]);
    expect(editsMessage(message(), YOUSEF, true)).toBe(false);
    expect(editsMessage(message({ removed: 'writer' }), YOUSEF, false)).toBe(false);
  });

  it('the writer removes it, the person quoted, or the project manager, whose own reads as theirs', () => {
    expect([YOUSEF, HANA, LAYLA].map((r) => removesMessage(message(), r, false))).toEqual(['writer', null, 'manager']);
    expect([YOUSEF, HANA, LAYLA].map((r) => removesMessage(said, r, false))).toEqual(['quoted', 'writer', 'manager']);
    expect(removesMessage(message({ authorId: LAYLA.userId }), LAYLA, false)).toBe('writer');
    expect([YOUSEF, HANA, LAYLA].map((r) => removesMessage(said, r, true))).toEqual([null, null, null]);
    expect(removesMessage(message({ removed: 'writer' }), LAYLA, false)).toBeNull();
    // Someone with no person of their own on the project is never taken for a person quoted.
    expect(removesMessage(said, { ...YOUSEF, personId: null }, false)).toBeNull();
  });

  it('words added by hand are the words of the person quoted, on the day they were said', () => {
    expect([speakerOf(message()), saidOnDay(message())]).toEqual(['yousef', '2027-03-08']);
    expect([speakerOf(said), saidOnDay(said)]).toEqual(['yousef', '2027-03-07']);
  });
});

describe('the "New" line', () => {
  const messages = [message({ id: 'a', number: 1 }), message({ id: 'b', number: 2, authorId: HANA.userId }), message({ id: 'c', number: 3 }), message({ id: 'd', number: 4, authorId: HANA.userId })];

  it('stands before the first message after the reader’s own place that they did not write', () => {
    expect(firstNew(messages, 1, YOUSEF.userId)).toBe('b');
    expect(firstNew(messages, 2, YOUSEF.userId)).toBe('d');
    expect(firstNew([...messages].reverse(), 1, YOUSEF.userId)).toBe('b');
  });

  it('is not drawn when nothing is new, when only their own words are, or on a first visit', () => {
    expect(firstNew(messages, 4, YOUSEF.userId)).toBeNull();
    expect(firstNew(messages.slice(0, 3), 2, YOUSEF.userId)).toBeNull();
    expect(firstNew(messages, null, YOUSEF.userId)).toBeNull();
  });
});

describe('announcements', () => {
  const made = message({ authorId: LAYLA.userId, onDay: '2027-03-07', announcement: { until: '2027-03-14', ended: false } });

  it('stand for a week when no last day is given, and for fourteen days at most', () => {
    expect(announcementLastDay('2027-03-07')).toBe('2027-03-14');
    expect(['2027-03-06', '2027-03-07', '2027-03-21', '2027-03-22'].map((d) => isAnnouncementLastDay(d, '2027-03-07'))).toEqual([false, true, true, false]);
  });

  it('stand through their last day, unless ended or removed', () => {
    expect(['2027-03-10', '2027-03-14', '2027-03-15'].map((d) => announcementStands(made, d))).toEqual([true, true, false]);
    expect(announcementStands({ ...made, announcement: { until: '2027-03-14', ended: true } }, '2027-03-10')).toBe(false);
    expect(announcementStands({ ...made, removed: 'writer' }, '2027-03-10')).toBe(false);
    expect(announcementStands(message(), '2027-03-10')).toBe(false);
  });

  it('are on top until the reader’s own "Got it", and on Today for everyone but who made them', () => {
    expect([false, true].map((gotIt) => announcementOnTop(made, '2027-03-10', gotIt))).toEqual([true, false]);
    expect([YOUSEF, HANA, LAYLA].map((r) => announcementOnToday(made, '2027-03-10', false, r.userId))).toEqual([true, true, false]);
    expect(announcementOnToday(made, '2027-03-10', true, YOUSEF.userId)).toBe(false);
    expect(announcementOnToday(made, '2027-03-15', false, YOUSEF.userId)).toBe(false);
  });
});

describe('a draft', () => {
  const draft = (words: string, files: string[] = [], records = 0) => ({ words, files, records: Array.from({ length: records }, () => ({ type: 'plan_task' as const, id: uuidv7() })) });

  it('has words, a file, or both', () => {
    expect(draftRefusal(draft('Hello'))).toBeNull();
    expect(draftRefusal(draft('', ['f1']))).toBeNull();
    expect(draftRefusal(draft('  \n '))).toBe('messageEmpty');
  });

  it('holds 4,000 characters, counted as people count them, and ten files', () => {
    expect(draftRefusal(draft('x'.repeat(4000)))).toBeNull();
    expect(draftRefusal(draft('x'.repeat(4001)))).toBe('messageTooLong');
    // One character each, stored as two halves.
    expect(wordsLength('𝄞'.repeat(4000))).toBe(4000);
    expect(draftRefusal(draft('𝄞'.repeat(4000)))).toBeNull();
    expect(draftRefusal(draft('ok', Array.from({ length: 10 }, (_, i) => `f${i}`)))).toBeNull();
    expect(draftRefusal(draft('ok', Array.from({ length: 11 }, (_, i) => `f${i}`)))).toBe('tooManyFiles');
  });

  it('names one record for each mark in its words, twenty at most', () => {
    expect(draftRefusal(draft(`See ${RECORD_MARK}`, [], 1))).toBeNull();
    expect(draftRefusal(draft('See', [], 1))).toBe('badReferences');
    expect(draftRefusal(draft(`See ${RECORD_MARK}`))).toBe('badReferences');
    expect(draftRefusal(draft(RECORD_MARK.repeat(20), [], 20))).toBeNull();
    expect(draftRefusal(draft(RECORD_MARK.repeat(21), [], 21))).toBe('badReferences');
  });

  it('keeps its line breaks, with one kind of line end and nothing blank around it', () => {
    expect(cleanWords('  First line\r\nsecond\rthird \n')).toBe('First line\nsecond\nthird');
    // The database holds no null character, so a pasted one goes rather than failing the message.
    expect(cleanWords('a\0b\0')).toBe('ab');
  });
});

describe('words as they are drawn', () => {
  const people = [
    { id: 'layla', name: 'Layla Haddad' },
    { id: 'huda', name: 'هدى الشمري' },
  ];

  it('the people named and the records named, in their places, and never a record’s title', () => {
    expect(messageRuns(`Thanks. @Layla Haddad see ${RECORD_MARK}, then ${RECORD_MARK}`, people)).toEqual([
      { kind: 'text', text: 'Thanks. ' },
      { kind: 'person', text: '@Layla Haddad', personId: 'layla' },
      { kind: 'text', text: ' see ' },
      { kind: 'record', place: 0 },
      { kind: 'text', text: ', then ' },
      { kind: 'record', place: 1 },
    ]);
    expect(messageRuns('', people)).toEqual([]);
    expect(plainWords(`See ${RECORD_MARK} and ${RECORD_MARK}.`, (place) => `[${place + 1}]`)).toBe('See [1] and [2].');
    expect(plainWords('No record.', () => 'x')).toBe('No record.');
  });

  it('an address opens as a link, without the sentence’s own punctuation, in English and Arabic', () => {
    const links = (words: string) => messageRuns(words, people).flatMap((r) => (r.kind === 'link' ? [r.href] : []));
    expect(links('It is at https://example.com/a?b=1. And http://example.org/x_(y), too')).toEqual(['https://example.com/a?b=1', 'http://example.org/x_(y)']);
    expect(links('(see https://example.com/a)')).toEqual(['https://example.com/a']);
    expect(links('الرابط: https://example.com/a، وشكرًا')).toEqual(['https://example.com/a']);
    // Only addresses of the web, and never anything a click could run.
    expect(links('javascript:alert(1) ftp://example.com https:// www.example.com')).toEqual([]);
    expect(messageRuns('Go to https://example.com now', people)).toEqual([
      { kind: 'text', text: 'Go to ' },
      { kind: 'link', text: 'https://example.com', href: 'https://example.com' },
      { kind: 'text', text: ' now' },
    ]);
  });

  it('the people named are each found once, in Arabic too, and never inside an address', () => {
    expect(peopleNamed('@Layla Haddad and @هدى الشمري, @Layla Haddad again', people)).toEqual(['layla', 'huda']);
    expect(peopleNamed('https://example.com/@Layla Haddad', people)).toEqual([]);
    expect(peopleNamed('Layla Haddad', people)).toEqual([]);
  });
});

describe('files, the Teams link and live updates', () => {
  it('a picture the app can show is a photo, by the type read from its bytes; anything else a file', () => {
    expect(['image/png', 'image/jpeg', 'image/svg+xml', 'application/pdf'].map(messageFileKind)).toEqual(['photo', 'photo', 'file', 'file']);
  });

  it('a Teams link is https on Teams’ own addresses, and nothing that only looks like one', () => {
    expect(teamsLink('  https://Teams.Microsoft.com/l/channel/19%3aabc/General?groupId=1 ')).toBe('https://teams.microsoft.com/l/channel/19%3aabc/General?groupId=1');
    expect(teamsLink('https://teams.live.com')).toBe('https://teams.live.com/');
    for (const no of [
      '',
      'teams.microsoft.com/l/channel',
      'http://teams.microsoft.com/l/channel',
      'https://teams.microsoft.com.example.com/l',
      'https://teams.microsoft.com@example.com/l',
      'https://teams.microsoft.com:8443/l',
      'https://example.com/teams.microsoft.com/',
      'javascript:alert(1)',
      'https://teams.microsoft.com/a b',
      'https://teams.microsoft.com/"><script>',
      'https://teams.microsoft.com/a\\b',
      `https://teams.microsoft.com/${'a'.repeat(2000)}`,
    ])
      expect([no.slice(0, 60), teamsLink(no)]).toEqual([no.slice(0, 60), null]);
  });

  it('a live update names a channel, and anything else said there is ignored', () => {
    expect(talkEvent('{"org":"o","project":"p","channel":"c"}')).toEqual({ org: 'o', project: 'p', channel: 'c' });
    expect(talkEvent('{"org":"o","project":"p","channel":"c","proposal":true}')).toEqual({ org: 'o', project: 'p', channel: 'c', proposal: true });
    for (const no of ['', 'null', '{}', '{"org":"o","project":"p"}', 'not json']) expect(talkEvent(no)).toBeNull();
    // Only the ids are passed on, whatever a later version adds.
    expect(talkEvent('{"org":"o","project":"p","channel":"c","person":"x"}')).toEqual({ org: 'o', project: 'p', channel: 'c' });
  });
});

describe('what the routes take', () => {
  const ids = { projectId: uuidv7(), id: uuidv7() };

  it('a message with only its words is whole, in the team’s channel', () => {
    expect(PostMessageSchema.parse({ ...ids, channelId: null, words: 'Hello' })).toEqual({ ...ids, channelId: null, words: 'Hello', replyTo: null, files: [], records: [] });
  });

  it('words too long still reach the rule that refuses them by name, up to a bound', () => {
    expect(EditMessageSchema.safeParse({ messageId: ids.id, words: 'x'.repeat(CONVERSATION_LIMITS.words + 1) }).success).toBe(true);
    // A record its writer can no longer open has no type and no id to give back, so an edit keeps it by its place.
    const kept = (records: unknown[]) => EditMessageSchema.safeParse({ messageId: ids.id, words: RECORD_MARK, records }).success;
    expect([kept([{ keep: 0 }]), kept([{ type: 'decision', id: ids.id }]), kept([{ keep: -1 }]), kept([{ keep: CONVERSATION_LIMITS.records }]), kept([{ keep: 0, id: ids.id }])]).toEqual([true, true, false, false, false]);
    expect(EditMessageSchema.safeParse({ messageId: ids.id, words: 'x'.repeat(CONVERSATION_LIMITS.words * 5 + 1) }).success).toBe(false);
  });

  it('what was said elsewhere has a person, a place from the list and a day', () => {
    const said = { ...ids, words: 'We cannot test.', personId: uuidv7(), where: 'teams', on: '2027-03-08' };
    expect(AddSaidSchema.safeParse(said).success).toBe(true);
    for (const wrong of [{ where: 'slack' }, { on: '8 March' }, { on: '2027-02-30' }, { personId: 'Sami' }, { files: [uuidv7()] }])
      expect([wrong, AddSaidSchema.safeParse({ ...said, ...wrong }).success]).toEqual([wrong, false]);
  });
});
