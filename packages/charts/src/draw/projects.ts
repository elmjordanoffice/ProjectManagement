import { dayNumber } from '../time';
import { diamond, spanBar } from './marks';
import { across, dayScale, down, type Shape } from './shapes';

/** A project's own dates, as go-live's small line takes them. Every date is "2026-03-10". */
export interface ProjectDates {
  today: string;
  start: string;
  /** The contract's date; two while nobody has settled which holds. */
  due: { on: string; or?: string | null };
  lands: { plan: string | null; pace: string | null };
  /** The day it went live. */
  metOn?: string | null;
}

/** A forecast with what it rests on. */
export interface ProjectHeading {
  on: string;
  basis: 'plan' | 'pace';
  late: boolean;
}

/** The date a contract holds a project to: the later of two that nobody has settled. */
const last = ({ due }: ProjectDates) => (due.or && due.or > due.on ? due.or : due.on);

/**
 * The one date a small line says a project is heading to. The pace so far is said once it is past the contract; until
 * then the plan is, so a project in time isn't measured by its slow start. Nothing where nothing can be forecast yet.
 */
export function headingOf(dates: ProjectDates): ProjectHeading | null {
  const { plan, pace } = dates.lands;
  if (dates.metOn) return null;
  const say = (on: string, basis: ProjectHeading['basis']) => ({ on, basis, late: on > last(dates) });
  if (pace && (!plan || pace > last(dates))) return say(pace, 'pace');
  return plan ? say(plan, 'plan') : null;
}

export interface ProjectsCalendar {
  width: number;
  at: (date: string) => number;
}

/** Room at the end for half a landing's mark. */
const END = 8;

/** One calendar for every project in a list, so that their lines can be compared and Today stands in one place. */
export function projectsCalendar(projects: readonly ProjectDates[], width: number): ProjectsCalendar {
  const days = projects.flatMap((p) => [p.start, p.today, p.metOn ?? headingOf(p)?.on ?? p.today, last(p)]).map(dayNumber);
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

/** A project's line on the calendar: what has passed, the contract's date, where it is heading, and today through it. */
export function projectLine(width: number, dates: ProjectDates, calendar: ProjectsCalendar): ProjectLine {
  const { middle: y, mark, past, height } = PROJECT_LINE;
  const going = headingOf(dates);
  const today = calendar.at(dates.today);
  const start = calendar.at(dates.start);
  const due = calendar.at(last(dates));
  const now: Shape = { d: down(today, 1, height - 1), line: 'today', width: 2.5, round: true };
  const promised = [dates.due.on, ...(dates.due.or ? [dates.due.or] : [])].flatMap((on) => diamond('promised', calendar.at(on), y, { r: mark }));
  if (dates.metOn) {
    const met = calendar.at(dates.metOn);
    return { shapes: [spanBar(start, met, y, { height: past }), ...promised, ...diamond('met', met, y, { r: mark }), now], today, due, lands: null };
  }
  const lands = going ? calendar.at(going.on) : null;
  const shapes: Shape[] = [];
  const rest = (from: number, to: number, look: Omit<Shape, 'd'>) => {
    if (to > from) shapes.push({ d: across(from, to, y), ...look });
  };
  const planned = { line: 'planned', width: 1.5 } as const;
  if (lands !== null && going?.late) {
    rest(today, due - mark - 0.5, planned);
    rest(Math.max(due + mark, today) + 2.5, lands - mark - 2.5, { line: 'late', width: 2.5, dash: '5 4' });
  } else if (lands !== null) {
    rest(today, lands - mark - 1.5, planned);
    rest(lands + mark + 1.5, due - mark - 1.5, planned);
  } else {
    rest(today, due - mark - 0.5, planned);
  }
  shapes.push(spanBar(start, today, y, { height: past }));
  if (lands !== null) shapes.push(...diamond('forecast', lands, y, { r: mark, tone: going?.late ? 'late' : 'ink' }));
  shapes.push(...promised, now);
  return { shapes, today, due, lands };
}
