/**
 * Microsoft Project's XML format (MSPDI), the one Project writes with File, Save As, XML Format.
 * This reads what a plan import needs and nothing more: the tasks in their outline, their links,
 * the work resources and who is assigned to what. Values come back as the file holds them (lags in
 * tenths of a minute, durations in minutes); turning them into working days is the importer's job,
 * because it knows the project's calendar.
 */
import { XMLParser } from 'fast-xml-parser';

export interface MspdiLink {
  predecessorUid: string;
  /** 0 finish-to-finish, 1 finish-to-start, 2 start-to-finish, 3 start-to-start. */
  type: number;
  /** Tenths of a minute, as MSPDI stores a lag of time; a percentage lag is the percentage itself. */
  lag: number;
  /** How the lag was entered: 19 and 20 are percentages, the rest are lengths of time. */
  lagFormat: number | null;
}

export interface MspdiTask {
  uid: string;
  /** The row number Project shows. */
  id: number | null;
  name: string;
  outlineLevel: number;
  /** Minutes of work time, from the ISO 8601 duration Project writes (PT40H0M0S). */
  durationMinutes: number | null;
  milestone: boolean;
  summary: boolean;
  manual: boolean;
  start: string | null;
  finish: string | null;
  /** 0 ASAP, 1 ALAP, 2 must start on, 3 must finish on, 4 start no earlier than, 5 start no later than, 6 finish no earlier than, 7 finish no later than. */
  constraintType: number | null;
  constraintDate: string | null;
  deadline: string | null;
  percentComplete: number;
  notes: string | null;
  predecessors: MspdiLink[];
}

export interface MspdiResource {
  uid: string;
  name: string;
  /** 0 material, 1 work, 2 cost. */
  type: number | null;
}

export interface MspdiAssignment {
  taskUid: string;
  resourceUid: string;
  /** 1 is full time. */
  units: number;
}

export interface MspdiProject {
  title: string | null;
  minutesPerDay: number;
  minutesPerWeek: number;
  daysPerMonth: number;
  tasks: MspdiTask[];
  resources: MspdiResource[];
  assignments: MspdiAssignment[];
}

export type MspdiResult = { ok: true; project: MspdiProject } | { ok: false; reason: 'unreadable' | 'not_project' };

const parser = new XMLParser({
  ignoreAttributes: true,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
  isArray: (name) => name === 'Task' || name === 'Resource' || name === 'Assignment' || name === 'PredecessorLink',
});

/** The file's text: UTF-8 unless it starts with a UTF-16 byte order mark, as Project sometimes writes. */
export function xmlText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  return new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, '');
}

/** True when the bytes look like a Microsoft Project XML file, before parsing it all. */
export function looksLikeMspdi(bytes: Uint8Array): boolean {
  const head = xmlText(bytes.subarray(0, 4096));
  return /<\s*Project[\s>]/.test(head) && /schemas\.microsoft\.com\/project/i.test(head);
}

type X = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : typeof v === 'number' ? String(v) : null);
const int = (v: unknown): number | null => {
  const s = str(v);
  if (s === null) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const flag = (v: unknown) => str(v) === '1' || str(v)?.toLowerCase() === 'true';
/** "2027-02-01T08:00:00" to "2027-02-01". */
const day = (v: unknown): string | null => {
  const s = str(v);
  return s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
};

/** Minutes in an ISO 8601 duration such as PT40H0M0S or P1DT4H; days count as 24 hours, as the standard says. */
export function durationMinutes(text: string | null): number | null {
  if (!text) return null;
  const match = /^-?P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(text.trim());
  if (!match) return null;
  const [, d, h, m, s] = match;
  return Number(d ?? 0) * 1440 + Number(h ?? 0) * 60 + Number(m ?? 0) + Number(s ?? 0) / 60;
}

export function readMspdi(bytes: Uint8Array): MspdiResult {
  const text = xmlText(bytes);
  // A document type can declare entities that expand without limit; Project never writes one.
  if (/<!DOCTYPE|<!ENTITY/i.test(text.slice(0, 4096))) return { ok: false, reason: 'unreadable' };
  let root: X;
  try {
    root = parser.parse(text) as X;
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const project = root.Project as X | undefined;
  if (!project || typeof project !== 'object') return { ok: false, reason: 'not_project' };

  const list = (parent: unknown, child: string): X[] => {
    if (!parent || typeof parent !== 'object') return [];
    const items = (parent as X)[child];
    return Array.isArray(items) ? (items.filter((i) => i && typeof i === 'object') as X[]) : [];
  };

  const tasks: MspdiTask[] = [];
  for (const t of list(project.Tasks, 'Task')) {
    const uid = str(t.UID);
    if (uid === null || flag(t.IsNull)) continue;
    const outlineLevel = int(t.OutlineLevel) ?? 1;
    // Task 0 is the project's own summary row, which the plan does not keep as a task.
    if (uid === '0' || outlineLevel === 0) continue;
    tasks.push({
      uid,
      id: int(t.ID),
      name: str(t.Name) ?? '',
      outlineLevel,
      durationMinutes: durationMinutes(str(t.Duration)),
      milestone: flag(t.Milestone),
      summary: flag(t.Summary),
      manual: flag(t.Manual),
      start: day(t.Start),
      finish: day(t.Finish),
      constraintType: int(t.ConstraintType),
      constraintDate: day(t.ConstraintDate),
      deadline: day(t.Deadline),
      percentComplete: Math.max(0, Math.min(100, Math.round(int(t.PercentComplete) ?? 0))),
      notes: str(t.Notes),
      predecessors: list(t, 'PredecessorLink')
        .map((l) => ({ predecessorUid: str(l.PredecessorUID) ?? '', type: int(l.Type) ?? 1, lag: int(l.LinkLag) ?? 0, lagFormat: int(l.LagFormat) }))
        .filter((l) => l.predecessorUid !== ''),
    });
  }

  const resources: MspdiResource[] = [];
  for (const r of list(project.Resources, 'Resource')) {
    const uid = str(r.UID);
    const name = str(r.Name);
    if (uid === null || name === null || flag(r.IsNull)) continue;
    resources.push({ uid, name, type: int(r.Type) });
  }

  const assignments: MspdiAssignment[] = [];
  for (const a of list(project.Assignments, 'Assignment')) {
    const taskUid = str(a.TaskUID);
    const resourceUid = str(a.ResourceUID);
    if (taskUid === null || resourceUid === null) continue;
    assignments.push({ taskUid, resourceUid, units: int(a.Units) ?? 1 });
  }

  return {
    ok: true,
    project: {
      title: str(project.Title) ?? str(project.Name),
      minutesPerDay: int(project.MinutesPerDay) || 480,
      minutesPerWeek: int(project.MinutesPerWeek) || 2400,
      daysPerMonth: int(project.DaysPerMonth) || 20,
      tasks,
      resources,
      assignments,
    },
  };
}
