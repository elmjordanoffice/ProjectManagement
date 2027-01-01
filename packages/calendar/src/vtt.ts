/**
 * Reads a transcript the way Teams sends it: WebVTT, where what was said is either plain, or inside a voice tag that names the
 * speaker, or a small JSON object that names the speaker and the language too (docs/research/teams-and-calendars.md section 3).
 */
import type { TranscriptLine } from './calendar';

const CUE = /^(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})\s+-->\s+(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/;
const ms = (h: string | undefined, m: string, s: string, rest: string) => ((Number(h ?? 0) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(rest);
const MARKS: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&lrm;': '\u200e', '&rlm;': '\u200f' };
const plain = (text: string) => text.replace(/<[^>]*>/g, '').replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, (mark) => MARKS[mark]!);
const word = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

function said(payload: string): Pick<TranscriptLine, 'speaker' | 'text' | 'language'>[] {
  if (payload.startsWith('{')) {
    try {
      const cue = JSON.parse(payload) as Record<string, unknown>;
      return [{ speaker: word(cue['speakerName']), text: word(cue['spokenText']) ?? '', language: word(cue['spokenLanguage']) }];
    } catch {
      // Words that only begin with a brace.
    }
  }
  const voices = [...payload.matchAll(/<v(?:\.[^\s>]*)?(?:\s+([^>]*))?>([\s\S]*?)(?:<\/v>|(?=<v[\s.>])|$)/g)];
  if (voices.length) return voices.map(([, name, text]) => ({ speaker: word(plain(name ?? '')), text: plain(text!).trim(), language: null }));
  return [{ speaker: null, text: plain(payload).trim(), language: null }];
}

export function readVtt(file: string): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  for (const block of file.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const rows = block.split('\n');
    const at = rows.findIndex((row) => CUE.test(row));
    if (at < 0) continue;
    const [, h1, m1, s1, r1, h2, m2, s2, r2] = CUE.exec(rows[at]!)!;
    const when = { from: ms(h1, m1!, s1!, r1!), to: ms(h2, m2!, s2!, r2!) };
    for (const part of said(rows.slice(at + 1).join('\n').trim())) if (part.text) lines.push({ ...when, ...part });
  }
  return lines;
}
