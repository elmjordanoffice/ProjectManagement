/**
 * What a browser holds of a channel, and how what is read later is joined to it (docs/conversation.md section 5.7). Pure:
 * the page draws from this and works nothing out itself.
 */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { announcementStands, firstNew } from '@almodeer/domain';

export type Held = AppRouterOutputs['conversation']['page'];
export type News = AppRouterOutputs['conversation']['newer'];
export type Said = Held['onTop'][number];
export type Thread = Held['messages'][number];

const byNumber = (a: { number: number }, b: { number: number }) => a.number - b.number;

/** What is new or changed since the last answer, joined to what is held; null when so much is new that the page is read again. */
export function joinNews(held: Held, news: News): Held | null {
  if (news.gap) return null;
  const threads = new Map(held.messages.map((m) => [m.id, m]));
  const drawn = new Map(news.thumbnails.map((t) => [t.fileId, t.thumbnail]));
  const counts = new Map(news.replyCounts.map((r) => [r.messageId, r.count]));
  for (const said of news.messages) {
    if (said.replyTo === null) {
      const was = threads.get(said.id);
      // A page opened further back ends before what is new, and a message put after its end would seem to follow it.
      if (was) threads.set(said.id, { ...said, replies: was.replies });
      else if (!held.hasNewer && said.number > (held.messages[0]?.number ?? 0)) threads.set(said.id, { ...said, replies: { count: 0, shown: [] } });
      continue;
    }
    const over = threads.get(said.replyTo);
    if (!over) continue;
    const shown = over.replies.shown;
    const known = shown.some((r) => r.id === said.id);
    // One further back than those shown is counted, and read with the earlier ones.
    if (!known && shown.length > 0 && shown.length < over.replies.count && said.number < shown[0]!.number) continue;
    threads.set(over.id, { ...over, replies: { ...over.replies, shown: [...shown.filter((r) => r.id !== said.id), said].sort(byNumber) } });
  }
  const withDrawn = <M extends Said>(m: M): M => (m.files.some((f) => drawn.has(f.id)) ? { ...m, files: m.files.map((f) => ({ ...f, thumbnail: drawn.get(f.id) ?? f.thumbnail })) } : m);
  const messages = [...threads.values()].sort(byNumber).map((m) => {
    const shown = m.replies.shown.map(withDrawn);
    return withDrawn({ ...m, replies: { count: Math.max(counts.get(m.id) ?? m.replies.count, shown.length), shown } });
  });
  const all = new Map([...held.onTop, ...messages, ...news.messages].map((m) => [m.id, m]));
  return {
    ...held,
    messages,
    onTop: news.onTop.flatMap((id) => all.get(id) ?? []),
    pinned: news.pinned,
    channel: news.channel,
    archived: news.archived,
    asOf: news.asOf,
    lastNumber: Math.max(held.lastNumber, news.lastNumber),
  };
}

/** The page before or after what is held, put at its end of it. Where the reader left off stays as it was when they came. */
export function joinPage(held: Held, page: Held, end: 'older' | 'newer'): Held {
  const known = new Set(held.messages.map((m) => m.id));
  const more = page.messages.filter((m) => !known.has(m.id));
  return {
    ...held,
    messages: end === 'older' ? [...more, ...held.messages] : [...held.messages, ...more],
    ...(end === 'older' ? { hasOlder: page.hasOlder } : { hasNewer: page.hasNewer }),
  };
}

/** Earlier replies to a message, put before those shown. */
export function joinReplies(held: Held, messageId: string, earlier: readonly Said[]): Held {
  return {
    ...held,
    messages: held.messages.map((m) => {
      if (m.id !== messageId) return m;
      const known = new Set(m.replies.shown.map((r) => r.id));
      const shown = [...earlier.filter((r) => !known.has(r.id)), ...m.replies.shown].sort(byNumber);
      return { ...m, replies: { count: Math.max(m.replies.count, shown.length), shown } };
    }),
  };
}

/** Everything held, a message before its replies. */
export const everyMessage = (held: Pick<Held, 'messages'>): Said[] => held.messages.flatMap((m) => [m, ...m.replies.shown]);

export type Row =
  | { kind: 'day'; key: string; day: string; /** What is new begins with it. */ fresh: boolean }
  | { kind: 'fresh'; key: string }
  | { kind: 'message'; key: string; said: Said; /** What it answers. */ answers: Said | null; /** Somebody else's reply, written since the reader was here last. */ fresh: boolean }
  | { kind: 'earlier'; key: string; to: Thread; count: number };

/** How many replies stand under a message before the reader asks for the rest; one that is new always does. */
const REPLIES = 3;

/**
 * The channel as rows, one under the other: a day, its messages, and under each its replies. Where the reader left off is a
 * line of its own, or the day's where a new day begins there. A reply to an older message is new by itself, since what
 * stands under it may have been read long ago.
 */
export function rowsOf(held: Pick<Held, 'messages' | 'place' | 'me'>, opened: ReadonlySet<string> = new Set()): Row[] {
  const { messages, place, me } = held;
  const first = firstNew(messages, place, me.userId);
  const isNew = (m: Said) => place !== null && m.number > place && m.authorId !== me.userId;
  const rows: Row[] = [];
  let day: string | null = null;
  for (const message of messages) {
    const begins = message.id === first;
    if (message.onDay !== day) rows.push({ kind: 'day', key: `day ${message.onDay}`, day: message.onDay, fresh: begins });
    else if (begins) rows.push({ kind: 'fresh', key: 'fresh' });
    day = message.onDay;
    rows.push({ kind: 'message', key: message.id, said: message, answers: null, fresh: false });
    const { shown, count } = message.replies;
    const from = opened.has(message.id) ? 0 : Math.max(0, Math.min(shown.length - REPLIES, ...shown.flatMap((r, i) => (isNew(r) ? [i] : []))));
    const seen = shown.slice(from);
    if (seen.length < count) rows.push({ kind: 'earlier', key: `earlier ${message.id}`, to: message, count: count - seen.length });
    // Under a message that is itself new its replies are too, and the line over it says so.
    const over = first !== null && isNew(message);
    for (const reply of seen) rows.push({ kind: 'message', key: reply.id, said: reply, answers: message, fresh: isNew(reply) && !over });
  }
  return rows;
}

/** The message the page opens at: the one its address names, else the first that is new. Null for the newest. */
export function opensAt(held: Held): string | null {
  return held.focus?.messageId ?? firstNew(everyMessage(held), held.place, held.me.userId);
}

/**
 * What was announced and still stands: whole until the reader says "Got it", then one line that leads to it among the
 * messages. Whoever wrote it has nothing to be told, so theirs is the line from the start.
 */
export function announcements(held: Held): { whole: Said[]; lines: Said[] } {
  const own = (m: Said) => m.authorId === held.me.userId;
  const whole = held.onTop.filter((m) => !own(m));
  const told = new Set(whole.map((m) => m.id));
  const standing = new Map([...held.onTop, ...held.messages].filter((m) => !told.has(m.id) && announcementStands(m, held.today)).map((m) => [m.id, m]));
  return { whole, lines: [...standing.values()].sort(byNumber) };
}

/** Photos shown with no thumbnail yet, which the next answer is asked to bring. */
export const undrawn = (held: Held): string[] => everyMessage(held).flatMap((m) => m.files.flatMap((f) => (f.kind === 'photo' && f.thumbnail === null ? [f.id] : []))).slice(0, 100);

/** Where a message is among what is held, by the message at the top of its thread. */
export function threadOf(held: Pick<Held, 'messages'>, id: string): string | null {
  return held.messages.find((m) => m.id === id || m.replies.shown.some((r) => r.id === id))?.id ?? null;
}

/** Cards beside the messages they came from: each level with its own, and lower only where the one above needs the room. */
export function levels(cards: readonly { id: string; at: number; height: number }[], gap: number): { tops: Record<string, number>; foot: number } {
  const tops: Record<string, number> = {};
  let free = 0;
  for (const card of [...cards].sort((a, b) => a.at - b.at)) {
    tops[card.id] = Math.max(free, card.at);
    free = tops[card.id]! + card.height + gap;
  }
  return { tops, foot: Math.max(0, free - gap) };
}
