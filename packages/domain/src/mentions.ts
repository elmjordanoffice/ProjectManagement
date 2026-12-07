/**
 * Mentions in task comments (UX-55): "@" followed by the name of someone on the project. A mention
 * only shows the name; nothing is sent to the person. The server finds the mentions in what was
 * written, so a comment can only mention people who are on the project, and the app draws the same
 * spans when it shows the comment.
 */

export interface Mentionable {
  id: string;
  name: string;
}

/** Where a mention sits in the text: `start` is the "@", `end` is just after the name. */
export interface Mention {
  personId: string;
  start: number;
  end: number;
}

/** Letters and digits in any script, so "@Sara" is not a mention inside "@Sarah". */
const WORD = /[\p{L}\p{N}_]/u;

/**
 * The mentions in a comment, in order. Where two names start the same way ("Sara" and "Sara
 * Odeh"), the longer one written wins. Names are matched exactly as the project lists them.
 */
export function findMentions(body: string, people: readonly Mentionable[]): Mention[] {
  const byLength = people.filter((p) => p.name.trim() !== '').sort((a, b) => b.name.length - a.name.length);
  const out: Mention[] = [];
  for (let at = body.indexOf('@'); at >= 0; at = body.indexOf('@', at + 1)) {
    if (at > 0 && WORD.test(body[at - 1]!)) continue;
    const person = byLength.find((p) => body.startsWith(p.name, at + 1) && !WORD.test(body[at + 1 + p.name.length] ?? ''));
    if (!person) continue;
    out.push({ personId: person.id, start: at, end: at + 1 + person.name.length });
    at += person.name.length;
  }
  return out;
}

/** The text split into plain runs and mentions, for drawing a comment. */
export function mentionRuns(body: string, people: readonly Mentionable[]): { text: string; personId: string | null }[] {
  const runs: { text: string; personId: string | null }[] = [];
  let from = 0;
  for (const m of findMentions(body, people)) {
    if (m.start > from) runs.push({ text: body.slice(from, m.start), personId: null });
    runs.push({ text: body.slice(m.start, m.end), personId: m.personId });
    from = m.end;
  }
  if (from < body.length) runs.push({ text: body.slice(from), personId: null });
  return runs;
}

/**
 * What the person is typing as a mention at the caret: the text after an "@" that starts a word,
 * up to the caret, while it could still be the start of a name. Null when the caret is not in one.
 */
export function mentionQuery(body: string, caret: number): { start: number; query: string } | null {
  const before = body.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at < 0 || (at > 0 && WORD.test(before[at - 1]!))) return null;
  const query = before.slice(at + 1);
  // A name has at most a few words; a line break or a long run of text ends the mention.
  if (/[\n@]/.test(query) || query.length > 60 || query.split(' ').length > 4) return null;
  return { start: at, query };
}

/** The people whose name starts a word with what was typed, best matches first, at most `limit`. */
export function mentionMatches<P extends Mentionable>(people: readonly P[], query: string, limit = 6): P[] {
  const q = query.trim().toLocaleLowerCase();
  const scored = people
    .map((p) => {
      const name = p.name.toLocaleLowerCase();
      const rank = name.startsWith(q) ? 0 : name.split(/\s+/).some((w) => w.startsWith(q)) ? 1 : -1;
      return { p, rank };
    })
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.p.name.localeCompare(b.p.name));
  return scored.slice(0, limit).map((x) => x.p);
}
