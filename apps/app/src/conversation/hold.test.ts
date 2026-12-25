import { describe, expect, it } from 'vitest';
import { announcements, joinNews, joinPage, joinReplies, levels, opensAt, rowsOf, threadOf, undrawn, type Held, type News, type Said, type Thread } from './hold';

const LAYLA = 'layla';
const said = (number: number, over: Partial<Said> = {}): Said => ({
  id: `m${number}`,
  number,
  replyTo: null,
  authorId: 'hana',
  authorPersonId: 'p-hana',
  words: `Words ${number}`,
  origin: 'app',
  said: null,
  onDay: '2027-03-08',
  edited: false,
  removed: null,
  pinned: false,
  announcement: null,
  channelId: 'c',
  at: '2027-03-08T07:12:00.000Z',
  author: 'Hana Aziz',
  saidBy: null,
  people: [],
  records: [],
  files: [],
  may: { edit: false, remove: null },
  ...over,
});
const thread = (number: number, over: Partial<Said> = {}, shown: Said[] = [], count = shown.length): Thread => ({ ...said(number, over), replies: { count, shown } });
const held = (messages: Thread[], over: Partial<Held> = {}): Held => ({
  channel: { id: 'c', kind: 'team', deputyReads: true, teamsUrl: null, may: { read: true, write: true, run: true } },
  deputy: true,
  me: { userId: LAYLA, personId: 'p-layla' },
  readers: [],
  archived: false,
  today: '2027-03-10',
  timeZone: 'Asia/Riyadh',
  place: null,
  onTop: [],
  messages,
  hasOlder: false,
  hasNewer: false,
  focus: null,
  pinned: [],
  asOf: '2027-03-10T08:00:00.000Z',
  lastNumber: Math.max(0, ...messages.flatMap((m) => [m.number, ...m.replies.shown.map((r) => r.number)])),
  ...over,
});
const news = (messages: Said[], over: Partial<News> = {}): News => ({
  gap: false,
  messages,
  replyCounts: [],
  thumbnails: [],
  onTop: [],
  pinned: [],
  channel: held([]).channel,
  archived: false,
  asOf: '2027-03-10T09:00:00.000Z',
  lastNumber: Math.max(0, ...messages.map((m) => m.number)),
  ...over,
});
const keys = (h: Held, opened?: Set<string>) => rowsOf(h, opened).map((r) => r.key);

describe('joining what is new', () => {
  it('puts a new message last, once, and a changed one where it was with its replies', () => {
    const was = held([thread(1, {}, [said(2, { replyTo: 'm1' })]), thread(3)]);
    const now = joinNews(was, news([said(1, { words: 'Changed', edited: true }), said(3), said(4)]))!;
    expect(now.messages.map((m) => m.id)).toEqual(['m1', 'm3', 'm4']);
    expect(now.messages[0]).toMatchObject({ words: 'Changed', edited: true, replies: { count: 1, shown: [{ id: 'm2' }] } });
    expect(now).toMatchObject({ lastNumber: 4, asOf: '2027-03-10T09:00:00.000Z' });
  });

  it('puts a reply under its message, counted as the server counts it', () => {
    const was = held([thread(1, {}, [said(30, { replyTo: 'm1' })], 25)]);
    const now = joinNews(was, news([said(31, { replyTo: 'm1' }), said(4, { replyTo: 'm1', edited: true })], { replyCounts: [{ messageId: 'm1', count: 26 }] }))!;
    // The fourth is among the earlier ones, which are read when they are asked for.
    expect(now.messages[0]!.replies).toMatchObject({ count: 26, shown: [{ id: 'm30' }, { id: 'm31' }] });
  });

  it('puts nothing after a page that was opened further back, and still changes what is on it', () => {
    const was = held([thread(1), thread(2)], { hasNewer: true });
    const now = joinNews(was, news([said(90), said(2, { removed: 'writer', words: null })]))!;
    expect(now.messages.map((m) => [m.id, m.removed])).toEqual([['m1', null], ['m2', 'writer']]);
    expect(now.lastNumber).toBe(90);
  });

  it('says to read the page again where too much is new', () => {
    expect(joinNews(held([thread(1)]), news([], { gap: true }))).toBeNull();
  });

  it('puts a photo’s picture in once it is drawn, and asks for no other', () => {
    const photo = { id: 'f1', name: 'whiteboard.png', size: 9, kind: 'photo' as const, contentType: 'image/png', thumbnail: null };
    const file = { ...photo, id: 'f2', kind: 'file' as const };
    const was = held([thread(1, { files: [photo, file] })]);
    expect(undrawn(was)).toEqual(['f1']);
    const now = joinNews(was, news([], { thumbnails: [{ fileId: 'f1', thumbnail: '/drawn' }] }))!;
    expect(now.messages[0]!.files.map((f) => f.thumbnail)).toEqual(['/drawn', null]);
    expect(undrawn(now)).toEqual([]);
  });

  it('takes an announcement off the top, and puts a new one there', () => {
    const until = { until: '2027-03-14', ended: false };
    const was = held([thread(1, { announcement: until })], { onTop: [said(1, { announcement: until })] });
    const now = joinNews(was, news([said(2, { announcement: until })], { onTop: ['m2'] }))!;
    expect(now.onTop.map((m) => m.id)).toEqual(['m2']);
  });

  it('puts pages and earlier replies at their own end, each message once', () => {
    const was = held([thread(5), thread(6, {}, [said(9, { replyTo: 'm6' })], 3)], { hasOlder: true, hasNewer: true });
    expect(joinPage(was, held([thread(4), thread(5)]), 'older')).toMatchObject({ hasOlder: false, hasNewer: true, messages: [{ id: 'm4' }, { id: 'm5' }, { id: 'm6' }] });
    expect(joinPage(was, held([thread(6), thread(10)], { hasNewer: true }), 'newer')).toMatchObject({ hasOlder: true, hasNewer: true, messages: [{ id: 'm5' }, { id: 'm6' }, { id: 'm10' }] });
    expect(joinReplies(was, 'm6', [said(7, { replyTo: 'm6' }), said(9, { replyTo: 'm6' })]).messages[1]!.replies).toMatchObject({ count: 3, shown: [{ id: 'm7' }, { id: 'm9' }] });
  });
});

describe('the rows', () => {
  it('stand under their days, a reply right under what it answers', () => {
    const h = held([thread(1, {}, [said(3, { replyTo: 'm1' })]), thread(2), thread(4, { onDay: '2027-03-09' })]);
    expect(keys(h)).toEqual(['day 2027-03-08', 'm1', 'm3', 'm2', 'day 2027-03-09', 'm4']);
    expect(rowsOf(h)[2]).toMatchObject({ answers: { id: 'm1' }, fresh: false });
  });

  it('say where the reader left off, on the day’s own line where a day begins there', () => {
    const messages = [thread(1), thread(2), thread(3, { onDay: '2027-03-09' })];
    expect(keys(held(messages, { place: 1 }))).toEqual(['day 2027-03-08', 'm1', 'fresh', 'm2', 'day 2027-03-09', 'm3']);
    expect(rowsOf(held(messages, { place: 2 })).filter((r) => r.kind === 'day')).toMatchObject([{ fresh: false }, { fresh: true }]);
  });

  it('say nothing is new on a first visit, nor of one’s own words', () => {
    expect(keys(held([thread(1), thread(2)]))).not.toContain('fresh');
    expect(keys(held([thread(1), thread(2, { authorId: LAYLA })], { place: 1 }))).not.toContain('fresh');
  });

  it('mark a new reply to an older message by itself, and draw no line over what was read', () => {
    const h = held([thread(1, {}, [said(9, { replyTo: 'm1' })]), thread(2)], { place: 5 });
    expect(keys(h)).toEqual(['day 2027-03-08', 'm1', 'm9', 'm2']);
    expect(rowsOf(h)[2]).toMatchObject({ fresh: true });
    expect(opensAt(h)).toBe('m9');
  });

  it('fold the earlier replies, never one that is new, and open them where they are asked for', () => {
    const replies = [2, 3, 4, 5, 6].map((n) => said(n, { replyTo: 'm1' }));
    const h = held([thread(1, {}, replies, 8)]);
    expect(keys(h)).toEqual(['day 2027-03-08', 'm1', 'earlier m1', 'm4', 'm5', 'm6']);
    expect(rowsOf(h)[2]).toMatchObject({ count: 5 });
    expect(keys(h, new Set(['m1']))).toEqual(['day 2027-03-08', 'm1', 'earlier m1', 'm2', 'm3', 'm4', 'm5', 'm6']);
    expect(keys({ ...h, place: 2 })).toEqual(['day 2027-03-08', 'm1', 'earlier m1', 'm3', 'm4', 'm5', 'm6']);
  });
});

describe('where it opens, and what stands over it', () => {
  it('opens at what the address names, else at the first new one, else at the newest', () => {
    const messages = [thread(1), thread(2), thread(3)];
    expect(opensAt(held(messages, { place: 1, focus: { messageId: 'm3', replyTo: null } }))).toBe('m3');
    expect(opensAt(held(messages, { place: 1 }))).toBe('m2');
    expect(opensAt(held(messages, { place: 3 }))).toBeNull();
    expect(threadOf(held([thread(1, {}, [said(2, { replyTo: 'm1' })])]), 'm2')).toBe('m1');
    expect(threadOf(held(messages), 'gone')).toBeNull();
  });

  it('shows an announcement whole until "Got it", then as a line, and to its writer as a line from the start', () => {
    const one = said(1, { announcement: { until: '2027-03-14', ended: false } });
    const past = thread(2, { announcement: { until: '2027-03-09', ended: false } });
    const messages = [{ ...one, replies: { count: 0, shown: [] } }, past];
    expect(announcements(held(messages, { onTop: [one] }))).toMatchObject({ whole: [{ id: 'm1' }], lines: [] });
    expect(announcements(held(messages))).toMatchObject({ whole: [], lines: [{ id: 'm1' }] });
    expect(announcements(held([{ ...messages[0]!, authorId: LAYLA } as Thread], { onTop: [{ ...one, authorId: LAYLA }] }))).toMatchObject({ whole: [], lines: [{ id: 'm1' }] });
  });

  it('puts each card level with its message, and lower only where the one over it needs the room', () => {
    expect(levels([{ id: 'b', at: 60, height: 100 }, { id: 'a', at: 40, height: 80 }, { id: 'c', at: 600, height: 50 }], 16)).toEqual({ tops: { a: 40, b: 136, c: 600 }, foot: 650 });
    expect(levels([], 16)).toEqual({ tops: {}, foot: 0 });
  });
});
