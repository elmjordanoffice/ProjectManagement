/**
 * What a meeting's brief opens on: the one difficult topic, what is hard about it, a sentence to say aloud, and what isn't
 * for whoever the meeting is with (docs/commitments.md section 7). The sentence promises nothing that nobody decided, and says
 * a day only where their own page gives it, which is what the sheet for the table says.
 */
import { callDayWords, dayWords, interpolate, opening, type Locale, type Messages } from '@almodeer/i18n';
import { itemName } from '../../commitments/briefWords';
import type { Brief, BriefItem } from '../../commitments/data';

export interface Hard {
  /** What it is about, by its own name. */
  name: string;
  what: string;
  /** To be said to them as it stands, in its own language. */
  say: string;
  /** What stays with the reader: the day it is expected, or the earliest there is. The team may know both, and the sponsor the second. */
  apart: string | null;
  /** Who chose it, and how. */
  by: string;
}

type Piece = Extract<BriefItem, { source: 'commitment' }>;

/** The one day they were given for it. The contract's two are no day that can be named, and a day of our own plan was never said to them. */
function dayGiven({ sheet }: Brief, taskId: string): string | null {
  const row = [...sheet.weOwe, ...sheet.theyOwe].find((o) => o.kind === 'task' && o.id === taskId);
  return row && !row.other ? row.on : null;
}

export function hardOf(locale: Locale, m: Messages, brief: Brief): Hard | null {
  const { topic, today } = brief;
  if (!topic || !('ref' in topic)) return null;
  const item = Object.values(brief.sections).flat().find((i) => i.ref === topic.ref);
  if (!item) return null;
  const own = { name: itemName(item), apart: item.source === 'commitment' ? apartOf(locale, brief, item) : null };
  if (topic.by === 'deputy') return { ...own, what: topic.why, say: topic.opening, by: m.brief.topicByDeputy };
  const chosen = topic.deputyFailed ? m.brief.byRuleFailed : brief.canChoose ? '' : m.brief.byRule;
  const by = (why: string) => [why, chosen].filter(Boolean).join(' ');
  const { aloud, ...w } = callDayWords(locale, today).hard;
  const date = (text: string, on: string) => interpolate(text, { date: dayWords(locale, today).date(on) });
  const rule = m.brief.rules[topic.rule];
  if (item.source !== 'commitment') return { ...own, what: rule, say: aloud.issue, by: by('') };
  const given = dayGiven(brief, item.taskId);
  if (topic.rule === 'they_block') return { ...own, what: rule, say: given === null ? aloud.theirs : date(given < today ? aloud.theirsLate : aloud.theirsDue, given), by: by('') };
  const late = topic.rule === 'owed_late';
  // A day of the contract is theirs too, also where it gives two and none can be named.
  const ours = given === null && item.dueSource !== 'deadline';
  return {
    ...own,
    what: ours ? date(late ? w.lateOurs : w.riskOurs, item.due) : late ? w.late : w.risk,
    say: given === null || given < today !== late ? aloud.noDay : date(late ? aloud.late : aloud.risk, given),
    by: by(rule),
  };
}

function apartOf(locale: Locale, { today, with: who, earliest, sections }: Brief, item: Piece): string | null {
  const w = callDayWords(locale, today).hard;
  const said = (text: string, on: string, theirs: boolean) => {
    const what = interpolate(text, { date: dayWords(locale, today).date(on) });
    return theirs ? opening(what) : interpolate(w.apart, { what });
  };
  // Of what they owe, it is their own person's word.
  if (item.expectedOn && item.expectedOn >= today) return said(w.expected, item.expectedOn, who === 'team' || sections.theyOwe.includes(item));
  return earliest && earliest > item.due ? said(w.earliest, earliest, who === 'team' || who === 'sponsor') : null;
}
