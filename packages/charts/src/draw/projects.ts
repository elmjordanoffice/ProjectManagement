import { dayNumber } from '../time';
import { contractDay, diamond, spanBar, touching } from './marks';
import { across, clearOf, dashes, dayScale, down, type Shape } from './shapes';

/** A project's own dates, as go-live's small line takes them. Every date is "2026-03-10". */
export interface ProjectDates {
  today: string;
  /** Null where nobody has said when it starts: then nothing says how much has passed. */
  start: string | null;
  /** The contract's date; two while nobody has settled which holds. */
  due: { on: string; or?: string | null };
  /** Null where the reader reads no forecast. */
  lands: { plan: string | null; pace: string | null } | null;
  /** The day it went live. */
  metOn?: string | null;
  /** The reader isn't told whether it is live. */
  untold?: boolean;
}

/** Where a project's line lands: at the pace so far, as its words say (`goLiveDays`). Nothing where nothing can be forecast yet. */
export function headingOf({ due, lands, metOn }: ProjectDates): { on: string; late: boolean } | null {
  const on = metOn ? null : lands?.pace;
  return on ? { on, late: on > due.on } : null;
}

export interface ProjectsCalendar {
  width: number;
  at: (date: string) => number;
}

/** Room at the end for half a landing's mark. */
const END = 8;

/** One calendar for every project in a list, so that their lines can be compared and Today stands in one place. */
export function projectsCalendar(projects: readonly ProjectDates[], width: number): ProjectsCalendar {
  const days = projects.flatMap((p) => [p.start ?? p.today, p.today, p.metOn ?? headingOf(p)?.on ?? p.today, p.due.on, p.due.or ?? p.due.on]).map(dayNumber);
  const from = Math.min(...days);
  const scale = dayScale(from, Math.max(from + 1, ...days), 1, width - END);
  return { width, at: (date) => scale.at(dayNumber(date)) };
}

export const PROJECT_LINE = { height: 22, middle: 11, mark: 5.5, past: 5 } as const;

export interface ProjectLine {
  shapes: Shape[];
  today: number;
  due: number;
  lands: number | null;
}

/**
 * A project's line on the calendar: what has passed, the contract's date, where it is heading, and today through it. It
 * stands on glass, where no mark can hide a line under it, so its lines stop short of the diamonds and the heavy one is
 * seen to pass them.
 */
export function projectLine(width: number, dates: ProjectDates, calendar: ProjectsCalendar): ProjectLine {
  const { middle: y, mark, past, height } = PROJECT_LINE;
  const going = headingOf(dates);
  const today = calendar.at(dates.today);
  const due = calendar.at(dates.due.on);
  const second = dates.due.or ? calendar.at(dates.due.or) : null;
  const met = dates.metOn ? calendar.at(dates.metOn) : null;
  const lands = going ? calendar.at(going.on) : null;
  // Where two would lie on each other one is drawn: the day it went live, then the contract's, then the landing. The words say both.
  const promised = [due, ...(second === null ? [] : [second])].filter((x, i) => (met === null || !touching(x, met, mark)) && (i === 0 || !touching(x, due, mark)));
  const landing = lands === null || promised.some((x) => touching(x, lands, mark)) ? null : lands;
  // Only what is heavy keeps clear of the contract's day; every line keeps clear of a diamond.
  const free = (from: number, to: number, by: number, clear: number, least?: number) => clearOf(promised, from, to, by, least).flatMap(([a, b]) => clearOf([landing, met].filter((x) => x !== null), a, b, clear, least));
  const shapes: Shape[] = [];
  const rest = (from: number, to: number) => shapes.push(...free(from, to, 0, mark + 1, 1).map(([a, b]): Shape => ({ d: across(a, b, y), line: 'planned', width: 1.5 })));
  if (met === null) {
    rest(today, due);
    if (landing !== null && going?.late) shapes.push(...free(Math.max(due, today + 4), landing, 5, mark + 2.5).flatMap(([a, b]) => dashes(a, b, y, [5, 4], { line: 'late', width: 2.5 })));
  }
  // Nothing is drawn past the contract's date for a reader who isn't told whether it is live.
  const passed = met ?? (dates.untold ? Math.min(today, due) : today);
  if (dates.start) shapes.push(...free(calendar.at(dates.start), passed, 3.5, mark + 2, 1).map(([a, b]) => spanBar(a, b, y, { height: past })));
  if (landing !== null) shapes.push(...diamond('forecast', landing, y, { r: mark, tone: going?.late ? 'late' : 'ink' }));
  shapes.push(...promised.map((x) => contractDay(x, y, mark * 1.5)), ...(met === null ? [] : diamond('met', met, y, { r: mark })));
  shapes.push({ d: down(today, 1, height - 1), line: 'today', width: 2.5, round: true });
  return { shapes, today, due, lands };
}
