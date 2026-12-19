/**
 * Jira's text and dates as Almodeer keeps them. A description comes as wiki markup in the CSV and as
 * HTML in the XML; both become the same plain text, one line per paragraph, heading or list item, a
 * list item starting with "- ". A date comes as the exporting person's settings write it; the forms
 * Jira writes by default are read, and a date written only in numbers is left alone, since its day
 * and month could be either way round.
 */

/** Each line trimmed, inner spaces made one, empty lines dropped. */
function lines(text: string): string | null {
  const out = text
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .filter((l) => l !== '');
  return out.length > 0 ? out.join('\n') : null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Character references and the few named entities HTML text carries. */
function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, ref: string) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? Number.parseInt(ref.slice(2), 16) : Number(ref.slice(1));
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[ref.toLowerCase()] ?? match;
  });
}

/** Wiki markup as the CSV writes a description: headings, emphasis, lists, links, panels and code, as plain text. */
export function plainFromWiki(text: string | null): string | null {
  if (!text) return null;
  const out = text
    .replace(/\r\n?/g, '\n')
    .replace(/\{\{([^}\n]+)\}\}/g, '$1')
    // Blocks: {code}, {noformat}, {quote}, {panel:title=…}, {color:red} and their ends; their text stays.
    .replace(/\{(?:code|noformat|quote|panel|color)(?::[^}]*)?\}/gi, '\n')
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*h[1-6]\.\s*/, '')
        .replace(/^\s*bq\.\s*/, '')
        .replace(/^\s*[*#-]+\s+/, '- '),
    )
    // A table's row, | cell | cell |, as its cells side by side.
    .map((line) => (/^\s*\|/.test(line) ? line.replace(/^\s*\|\|?/, '').replace(/\|\|?\s*$/, '').replace(/\s*\|\|?\s*/g, ' | ') : line))
    .join('\n')
    .replace(/\[([^\]|\n]+)\|[^\]\n]+\]/g, '$1')
    .replace(/\[(https?:[^\]\n]+|mailto:[^\]\n]+|~[^\]\n]+)\]/g, (_, target: string) => target.replace(/^(mailto:|~)/, ''))
    .replace(/!([^!\s|]+\.(?:png|jpe?g|gif|svg|bmp|webp)(?:\|[^!\n]*)?)!/gi, '')
    .replace(/(^|[^\w*])\*([^*\n]+)\*(?=$|[^\w*])/gm, '$1$2')
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,;:!?])/gm, '$1$2')
    .replace(/(^|[\s(])\+([^+\n]+)\+(?=$|[\s).,;:!?])/gm, '$1$2')
    .replace(/(^|[\s(])-([^\s\-][^\-\n]*[^\s\-])-(?=$|[\s).,;:!?])/gm, '$1$2')
    .replace(/(^|[\s(])\^([^^\n]+)\^(?=$|[\s).,;:!?])/gm, '$1$2')
    .replace(/(^|[\s(])~([^~\n]+)~(?=$|[\s).,;:!?])/gm, '$1$2')
    .replace(/\\\\/g, '\n');
  return lines(out);
}

/** HTML as the XML writes a description: paragraphs, headings and list items each a line, every other tag removed. */
export function plainFromHtml(text: string | null): string | null {
  if (!text) return null;
  const out = text
    // Spacing in the source means nothing in HTML; the tags say where lines break.
    .replace(/\s+/g, ' ')
    .replace(/<(script|style)\b[^>]*>.*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|tr|blockquote|pre|table)\s*>/gi, '\n')
    .replace(/<(p|div|h[1-6]|ul|ol|tr|blockquote|pre|table)\b[^>]*>/gi, '\n')
    .replace(/<\/t[dh]\s*>/gi, ' | ')
    .replace(/<[^>]*>/g, '');
  return lines(decode(out).replace(/ \| \n/g, '\n'));
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** A month by its English name, written in full or by its first three letters or more: "Oct", "Sept", "October". */
function monthOf(word: string): number | null {
  const w = word.toLowerCase();
  const at = MONTHS.findIndex((m) => m.startsWith(w) && w.length >= 3);
  return at < 0 ? null : at + 1;
}

function isoDay(year: number, month: number, day: number): string | null {
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900 && year <= 2999)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  return date.toISOString().slice(0, 10);
}

const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

/**
 * The day a Jira date names, as written, whatever time and zone follow it: "21/Oct/26 4:15 PM" (the
 * CSV's default), "Wed, 21 Oct 2026 16:15:00 +0300" (the XML's), "2026-10-21", "21 Oct 2026" or
 * "Oct 21, 2026". Null for anything else, a date in numbers only included.
 */
export function jiraDay(text: string | null): string | null {
  if (!text) return null;
  const s = text.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(s);
  if (m) return isoDay(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/\s-]([a-z]{3,9})\.?[/\s-](\d{2}|\d{4})(?:$|[\s,T])/i.exec(s.replace(/^[a-z]{3,9},?\s+/i, ''));
  if (m) {
    const month = monthOf(m[2]!);
    return month ? isoDay(fullYear(m[3]!), month, Number(m[1])) : null;
  }
  m = /^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})(?:$|[\s,T])/i.exec(s.replace(/^[a-z]{3,9},\s+/i, ''));
  if (m) {
    const month = monthOf(m[1]!);
    return month ? isoDay(Number(m[3]), month, Number(m[2])) : null;
  }
  return null;
}
