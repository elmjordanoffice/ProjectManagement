/**
 * Bringing a plan in from Microsoft Project (its XML format) or from Excel (UX-41). Reading the
 * file gives an import plan: the tasks in their outline with durations in working days, the links
 * between them, the people named and what was left out and why. The preview and the import itself
 * both start again from that plan and the project as it is now, so what the manager saw is what is
 * written, and nothing is written that the plan would refuse if typed in by hand.
 */
import { isoFromSerial, looksLikeMspdi, readMspdi, readXlsx, type MspdiProject, type ReadCell, type ReadSheet, type ReadValue } from '@almodeer/documents';
import { isIsoDate, isoDay as isoDate } from '@almodeer/domain';
import { messages } from '@almodeer/i18n';
import { wouldCreateCycle, type Calendar, type ConstraintType, type LinkType } from '@almodeer/schedule';
import { z } from 'zod';
import { computePlan, POSITION_GAP, type PlanData, type TaskRow, type TaskStatus } from '../plan/snapshot';

export const MAX_IMPORT_TASKS = 2000;
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_PEOPLE_PER_TASK = 20;
/** Headings of columns that weren't read, which the preview names. */
const MAX_UNREAD = 20;
const MAX_HEADING = 60;
/** Rows the preview lists; the rest are counted. */
const PREVIEW_ROWS = 12;

const LINK_TYPES = ['FS', 'SS', 'FF', 'SF'] as const;
const CONSTRAINTS = ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'] as const;

const count = z.number().int().min(0);

export const importPlanSchema = z.object({
  tasks: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(300),
        level: z.number().int().min(1).max(100),
        /** Working days; zero is a milestone. A summary's duration comes from its tasks. */
        duration: z.number().int().min(0).max(3650),
        manual: z.boolean(),
        /** The dates the file gives, which an automatic task keeps only as a constraint. */
        start: isoDate.nullable(),
        finish: isoDate.nullable(),
        constraint: z.object({ type: z.enum(CONSTRAINTS), date: isoDate.nullable() }),
        deadline: isoDate.nullable(),
        percent: z.number().int().min(0).max(100),
        notes: z.string().max(10000).nullable(),
        people: z.array(z.object({ name: z.string().trim().min(1).max(200), allocation: z.number().int().min(1).max(100) })).max(MAX_PEOPLE_PER_TASK),
      }),
    )
    .min(1)
    .max(MAX_IMPORT_TASKS),
  links: z
    .array(
      z.object({
        from: z.number().int().min(0),
        to: z.number().int().min(0),
        type: z.enum(LINK_TYPES),
        lag: z.number().int().min(-3650).max(3650),
        lagUnit: z.enum(['d', '%']),
      }),
    )
    .max(MAX_IMPORT_TASKS * 5),
  warnings: z.object({
    skippedRows: count,
    summaryLinks: count,
    loopLinks: count,
    unknownLinks: count,
    unreadableLinks: count,
    duplicateLinks: count,
    levelsFixed: count,
    durationsRounded: count,
  }),
  /** The headings of columns that hold something and weren't read, as the file writes them. */
  unread: z.array(z.string().max(MAX_HEADING)).max(MAX_UNREAD).default([]),
});
export type ImportPlan = z.infer<typeof importPlanSchema>;
type ImportTask = ImportPlan['tasks'][number];
type ImportLink = ImportPlan['links'][number];
type Warnings = ImportPlan['warnings'];

export type ImportError = 'unsupported' | 'unreadable' | 'noTasks' | 'noTaskColumn' | 'tooMany';
export type ImportRead = { ok: true; plan: ImportPlan; source: 'project' | 'excel' } | { ok: false; error: ImportError };

const noWarnings = (): Warnings => ({ skippedRows: 0, summaryLinks: 0, loopLinks: 0, unknownLinks: 0, unreadableLinks: 0, duplicateLinks: 0, levelsFixed: 0, durationsRounded: 0 });

// ---------------------------------------------------------------------------------------------
// From the file to a draft: one shape for both formats, before the outline and links are checked.

type DraftLink = { ref: string; type: LinkType; lag: number; lagUnit: 'd' | '%' } | { unreadable: true };

interface DraftTask {
  /** What links in the file call this task: its ID in Project or Excel, or its place in the list. */
  ref: string;
  name: string;
  level: number;
  /** Working days as the file gives them, possibly in part days; null when the file gives none. */
  days: number | null;
  milestone: boolean;
  manual: boolean;
  start: string | null;
  finish: string | null;
  constraint: { type: ConstraintType; date: string | null } | null;
  deadline: string | null;
  percent: number;
  notes: string | null;
  people: { name: string; allocation: number }[];
  links: DraftLink[];
}

/** How long a unit of time is in working days, for durations and lags written as text. */
interface Units {
  minutesPerDay: number;
  daysPerWeek: number;
  daysPerMonth: number;
}

const toAscii = (s: string) =>
  s
    .replace(/[؜‎‏‪-‮⁦-⁩]/g, '')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/٪/g, '%');

/** Working days in one of a unit as Project writes it in English or Arabic: "days", "wks", "أيام". Null when unknown. */
function unitDays(unit: string, units: Units): number | null {
  const u = unit.toLowerCase().replace(/\?$/, '').replace(/^e(?=[a-z])/, '');
  if (u === '' || /^(d|dy|dys|day|days|يوم|أيام|ايام|ي)$/.test(u)) return 1;
  if (/^(w|wk|wks|week|weeks|أسبوع|أسابيع|اسبوع|اسابيع|أ)$/.test(u)) return units.daysPerWeek;
  if (/^(mo|mon|mons|month|months|شهر|أشهر|اشهر|شهور|ش)$/.test(u)) return units.daysPerMonth;
  if (/^(h|hr|hrs|hour|hours|ساعة|ساعات|س)$/.test(u)) return 60 / units.minutesPerDay;
  if (/^(m|min|mins|minute|minutes|دقيقة|دقائق|د)$/.test(u)) return 1 / units.minutesPerDay;
  return null;
}

/** "5 days", "2 wks", "0d", "3.5 days?", "5 أيام": working days, or null when it isn't a duration. */
export function durationDays(value: ReadValue, units: Units): number | null {
  if (typeof value === 'number') return value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const match = /^(\d+(?:\.\d+)?)\s*([^\d\s.]*)\s*\??$/.exec(toAscii(value).trim());
  if (!match) return null;
  const per = unitDays(match[2]!, units);
  return per === null ? null : Number(match[1]) * per;
}

/** "3", "5SS+2 days", "7FF-1d", "4SS+50%": what a predecessors cell holds, one link per entry. */
export function predecessorLinks(value: ReadValue, units: Units): DraftLink[] {
  if (value === null || typeof value === 'boolean' || typeof value === 'object') return [];
  const out: DraftLink[] = [];
  for (const raw of toAscii(String(value)).split(/[,،;]/)) {
    const item = raw.trim();
    if (!item) continue;
    const match = /^(\d+)\s*(FS|SS|FF|SF)?\s*(?:([+-])\s*(\d+(?:\.\d+)?)\s*(%|[^\d\s%]*)\s*\??)?$/i.exec(item);
    if (!match) {
      out.push({ unreadable: true });
      continue;
    }
    const type = (match[2]?.toUpperCase() ?? 'FS') as LinkType;
    const sign = match[3] === '-' ? -1 : 1;
    const size = match[4] ? Number(match[4]) : 0;
    if (match[5] === '%') {
      out.push({ ref: match[1]!, type, lag: sign * Math.round(size), lagUnit: '%' });
      continue;
    }
    const per = unitDays(match[5] ?? '', units);
    if (per === null) out.push({ unreadable: true });
    else out.push({ ref: match[1]!, type, lag: sign * Math.round(size * per), lagUnit: 'd' });
  }
  return out;
}

/** "Tariq Habib, Sami Odeh[50%]": each person, at full time unless a share follows the name. */
export function peopleIn(value: ReadValue): { name: string; allocation: number }[] {
  if (typeof value !== 'string') return [];
  const out: { name: string; allocation: number }[] = [];
  for (const raw of value.split(/[,،;]/)) {
    // The spaces are made one before the share is looked for: a cell of nothing but spaces would be gone through again from each of them.
    const said = raw.replace(/\s+/g, ' ').trim();
    const match = /^(.*?) ?\[ ?([\d.٠-٩]+) ?[%٪] ?\]$/.exec(said);
    const name = (match ? match[1]! : said).trim();
    if (!name) continue;
    const share = match ? Number(toAscii(match[2]!)) : 100;
    out.push({ name: name.slice(0, 200), allocation: Math.max(1, Math.min(100, Math.round(Number.isFinite(share) ? share : 100))) });
  }
  return out;
}

const MONTHS = /jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i;

/** A file may hold a day that no calendar has, or one in the year 9999 for "no end". It counts as no day, and the rest of the plan is read. */
const sound = (day: string | null): string | null => (day !== null && isIsoDate(day) ? day : null);

/** A date from a cell: a date cell, an ISO date, or a written date with an English month name. Numbers like 2/1/27 are left alone: day and month could be either way round. */
export function cellDate(value: ReadValue): string | null {
  if (value === null || typeof value === 'boolean') return null;
  if (typeof value === 'object') return sound(value.date);
  if (typeof value === 'number') return value > 20000 && value < 80000 ? isoFromSerial(value) : null;
  const text = toAscii(value).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) return sound(`${iso[1]}-${iso[2]}-${iso[3]}`);
  if (!MONTHS.test(text)) return null;
  const parsed = Date.parse(`${text.replace(/^[a-z]{3,9},?\s+(?=\d)/i, '')} UTC`);
  return Number.isFinite(parsed) ? sound(new Date(parsed).toISOString().slice(0, 10)) : null;
}

const MSPDI_LINK_TYPES: Record<number, LinkType> = { 0: 'FF', 1: 'FS', 2: 'SF', 3: 'SS' };
const MSPDI_CONSTRAINTS: Record<number, ConstraintType> = { 0: 'ASAP', 1: 'ALAP', 2: 'MSO', 3: 'MFO', 4: 'SNET', 5: 'SNLT', 6: 'FNET', 7: 'FNLT' };

function draftFromProject(project: MspdiProject): DraftTask[] {
  const minutesPerDay = project.minutesPerDay;
  const resources = new Map(project.resources.filter((r) => r.type === null || r.type === 1).map((r) => [r.uid, r.name]));
  const people = new Map<string, { name: string; allocation: number }[]>();
  for (const a of project.assignments) {
    const name = resources.get(a.resourceUid);
    if (!name) continue;
    const list = people.get(a.taskUid) ?? [];
    list.push({ name: name.trim().replace(/\s+/g, ' ').slice(0, 200), allocation: Math.max(1, Math.min(100, Math.round(a.units * 100))) });
    people.set(a.taskUid, list);
  }
  return project.tasks.map((t) => {
    const type = t.constraintType === null ? 'ASAP' : (MSPDI_CONSTRAINTS[t.constraintType] ?? 'ASAP');
    return {
      ref: t.uid,
      name: t.name,
      level: t.outlineLevel,
      days: t.durationMinutes === null ? null : t.durationMinutes / minutesPerDay,
      milestone: t.milestone,
      manual: t.manual,
      start: sound(t.start),
      finish: sound(t.finish),
      constraint: { type, date: type === 'ASAP' || type === 'ALAP' ? null : sound(t.constraintDate) },
      deadline: sound(t.deadline),
      percent: t.percentComplete,
      notes: t.notes,
      people: people.get(t.uid) ?? [],
      links: t.predecessors.map((l): DraftLink => {
        const linkType = MSPDI_LINK_TYPES[l.type] ?? 'FS';
        if (l.lagFormat === 19 || l.lagFormat === 20) return { ref: l.predecessorUid, type: linkType, lag: Math.round(l.lag), lagUnit: '%' };
        return { ref: l.predecessorUid, type: linkType, lag: Math.round(l.lag / 10 / minutesPerDay), lagUnit: 'd' };
      }),
    };
  });
}

type Column = 'name' | 'id' | 'duration' | 'start' | 'finish' | 'predecessors' | 'people' | 'level' | 'wbs' | 'percent' | 'notes' | 'deadline' | 'milestone';

/** Lower case, without spaces, punctuation, Arabic diacritics or the varieties of alef, so "Task Name" and "task_name" match. */
const fold = (s: string) =>
  toAscii(s)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[^\p{L}\p{N}%]/gu, '');

/** Column headings as Project's Excel export, Almodeer's own export (in both languages) and people write them. */
const HEADINGS: Record<Column, string[]> = (() => {
  const en = messages('en').transfer.columns;
  const ar = messages('ar').transfer.columns;
  const own = (key: keyof typeof en) => [en[key], ar[key]];
  const list: Record<Column, string[]> = {
    name: ['Name', 'Task Name', 'Task', 'Title', 'Activity', 'اسم المهمة', 'المهمة', 'الاسم', 'النشاط', ...own('name')],
    id: ['ID', 'Row', '#', 'Task ID', 'Unique ID', 'المعرف', 'الصف', 'رقم', ...own('row')],
    duration: ['Duration', 'Days', 'المدة', ...own('duration')],
    start: ['Start', 'Start Date', 'Begin', 'البداية', 'البدء', 'تاريخ البدء', ...own('start')],
    finish: ['Finish', 'End', 'Finish Date', 'End Date', 'Due', 'النهاية', 'الانتهاء', 'تاريخ الانتهاء', ...own('finish')],
    predecessors: ['Predecessors', 'Predecessor', 'Depends On', 'Dependencies', 'المهام السابقة', 'المهمة السابقة', 'السابق', 'السابقة', 'السوابق', 'يعتمد على', 'الاعتماديات', ...own('predecessors')],
    people: ['Resource Names', 'Resources', 'Assigned To', 'Assignee', 'Assignees', 'Owner', 'Owners', 'أسماء الموارد', 'الموارد', 'المكلفون', 'المسؤول', ...own('assigned')],
    level: ['Outline Level', 'Level', 'مستوى المخطط التفصيلي', 'المستوى', ...own('level')],
    wbs: ['WBS', 'Outline Number', 'رقم المخطط التفصيلي', ...own('wbs')],
    percent: ['% Complete', 'Percent Complete', 'Complete', 'Progress', 'نسبة الإنجاز', '% مكتمل', ...own('percent')],
    notes: ['Notes', 'Note', 'ملاحظات', 'الملاحظات', ...own('notes')],
    deadline: ['Deadline', 'الموعد النهائي', ...own('deadline')],
    milestone: ['Milestone', 'معلم', 'مرحلة رئيسية'],
  };
  return list;
})();
const HEADING_LOOKUP = new Map<string, Column>();
for (const [column, names] of Object.entries(HEADINGS) as [Column, string[]][]) for (const name of names) if (!HEADING_LOOKUP.has(fold(name))) HEADING_LOOKUP.set(fold(name), column);

const cellText = (cell: ReadCell | undefined): string => {
  const v = cell?.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return v.date;
  return String(v).trim();
};
const truthy = (v: ReadValue) => v === true || v === 1 || (typeof v === 'string' && /^(yes|y|true|1|نعم)$/i.test(v.trim()));

function findHeading(sheet: ReadSheet): { row: number; columns: Map<Column, number> } | null {
  for (let r = 0; r < Math.min(sheet.rows.length, 10); r++) {
    const columns = new Map<Column, number>();
    sheet.rows[r]!.forEach((cell, c) => {
      const column = HEADING_LOOKUP.get(fold(cellText(cell)));
      if (column && !columns.has(column)) columns.set(column, c);
    });
    if (columns.has('name')) return { row: r, columns };
  }
  return null;
}

function draftFromSheets(sheets: ReadSheet[], units: Units, warnings: Warnings): { tasks: DraftTask[]; unread: string[] } | 'noTaskColumn' {
  const found = sheets.map((sheet) => ({ sheet, heading: findHeading(sheet) })).find((s) => s.heading !== null);
  if (!found?.heading) return 'noTaskColumn';
  const { sheet, heading } = found;
  const at = (row: ReadCell[], column: Column): ReadValue => {
    const c = heading.columns.get(column);
    return c === undefined ? null : (row[c]?.value ?? null);
  };
  const rows = sheet.rows.slice(heading.row + 1);
  const read = new Set(heading.columns.values());
  const unread = sheet.rows[heading.row]!.flatMap((cell, c) => {
    const name = cellText(cell).replace(/\s+/g, ' ').slice(0, MAX_HEADING);
    return name && !read.has(c) && rows.some((row) => cellText(row[c]) !== '') ? [name] : [];
  }).slice(0, MAX_UNREAD);
  // A share column holds fractions (0.5) when Excel formats it as a percentage, or whole numbers (50) otherwise.
  const shares = rows.map((r) => at(r, 'percent')).filter((v): v is number => typeof v === 'number');
  const fractions = shares.length > 0 && shares.every((v) => v <= 1);
  const tasks: DraftTask[] = [];
  for (const row of rows) {
    const name = cellText(row[heading.columns.get('name')!]).replace(/\s+/g, ' ');
    if (!name) {
      if (row.some((cell) => cellText(cell) !== '')) warnings.skippedRows++;
      continue;
    }
    const levelValue = at(row, 'level');
    const wbs = at(row, 'wbs');
    const level =
      typeof levelValue === 'number'
        ? Math.round(levelValue)
        : typeof levelValue === 'string' && /^\d+$/.test(toAscii(levelValue).trim())
          ? Number(toAscii(levelValue).trim())
          : typeof wbs === 'string' && /^\d+(\.\d+)*$/.test(toAscii(wbs).trim())
            ? toAscii(wbs).trim().split('.').length
            : (row[heading.columns.get('name')!]?.indent ?? 0) + 1;
    // Level 0 is the project's own summary row, which Project writes first.
    if (level === 0) continue;
    const share = at(row, 'percent');
    const percent =
      typeof share === 'number'
        ? fractions
          ? share * 100
          : share
        : typeof share === 'string' && /^\s*\d+(\.\d+)?\s*%?\s*$/.test(toAscii(share))
          ? Number(toAscii(share).replace('%', '').trim())
          : 0;
    const id = at(row, 'id');
    const idText = typeof id === 'number' ? String(id) : typeof id === 'string' ? toAscii(id).trim() : '';
    const notes = at(row, 'notes');
    tasks.push({
      // Predecessors name tasks by their ID when the sheet has one, otherwise by their place in the list.
      ref: /^\d+$/.test(idText) ? String(Number(idText)) : String(tasks.length + 1),
      name: name.slice(0, 300),
      level,
      days: durationDays(at(row, 'duration'), units),
      milestone: truthy(at(row, 'milestone')),
      manual: false,
      start: cellDate(at(row, 'start')),
      finish: cellDate(at(row, 'finish')),
      constraint: null,
      deadline: cellDate(at(row, 'deadline')),
      percent: Math.max(0, Math.min(100, Math.round(Number.isFinite(percent) ? percent : 0))),
      notes: typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 10000) : null,
      people: peopleIn(at(row, 'people')),
      links: predecessorLinks(at(row, 'predecessors'), units),
    });
  }
  return { tasks, unread };
}

// ---------------------------------------------------------------------------------------------
// From a draft to an import plan: the outline made whole, durations in whole working days, and
// only links the plan would accept.

function planFromDraft(draft: DraftTask[], calendar: Calendar, warnings: Warnings, unread: string[] = []): ImportPlan {
  const levels: number[] = [];
  for (const task of draft) {
    const before = levels.length === 0 ? 0 : levels[levels.length - 1]!;
    const level = Math.max(1, Math.min(task.level, before + 1));
    if (level !== task.level) warnings.levelsFixed++;
    levels.push(level);
  }
  const summary = levels.map((level, i) => i + 1 < levels.length && levels[i + 1]! > level);
  const parents: (number | null)[] = [];
  const stack: number[] = [];
  levels.forEach((level, i) => {
    stack.length = level - 1;
    parents.push(level > 1 ? stack[level - 2]! : null);
    stack[level - 1] = i;
  });

  const tasks: ImportTask[] = draft.map((t, i) => {
    let days = t.days;
    // Without a duration, the file's own dates say how long the task takes, in this project's working days.
    if (days === null && t.start && t.finish && t.finish >= t.start) days = Math.max(0, calendar.workdaysBetween(t.start, t.finish) + (calendar.isWorkday(t.finish) ? 1 : 0));
    if (days === null) days = t.milestone ? 0 : 1;
    let duration = Math.round(days);
    // A task of a few hours stays a task: a day is the smallest length the plan has.
    if (days > 0 && duration === 0) duration = 1;
    if (!summary[i] && duration !== days) warnings.durationsRounded++;
    duration = Math.min(3650, duration);
    const constraint = !summary[i] && t.constraint && (t.constraint.type === 'ASAP' || t.constraint.type === 'ALAP' || t.constraint.date) ? t.constraint : { type: 'ASAP' as const, date: null };
    return {
      name: t.name.slice(0, 300),
      level: levels[i]!,
      duration: summary[i] ? 1 : duration,
      manual: !summary[i] && t.manual && t.start !== null,
      start: t.start,
      finish: t.finish,
      constraint,
      deadline: t.deadline,
      percent: summary[i] ? 0 : t.percent,
      notes: t.notes,
      people: summary[i] ? [] : dedupePeople(t.people).slice(0, MAX_PEOPLE_PER_TASK),
    };
  });

  const byRef = new Map<string, number>();
  draft.forEach((t, i) => {
    if (!byRef.has(t.ref)) byRef.set(t.ref, i);
  });
  const graphTasks = tasks.map((_, i) => ({ id: String(i), parentId: parents[i] === null ? null : String(parents[i]) }));
  const links: ImportLink[] = [];
  const graph: { predecessorId: string; successorId: string }[] = [];
  // Every pair met so far, kept or not, so a repeat is counted as a repeat however the first fared.
  const pairs = new Set<string>();
  draft.forEach((t, to) => {
    for (const link of t.links) {
      if ('unreadable' in link) {
        warnings.unreadableLinks++;
        continue;
      }
      const from = byRef.get(link.ref);
      const pair = `${from}:${to}`;
      const repeat = pairs.has(pair);
      pairs.add(pair);
      if (from === undefined) warnings.unknownLinks++;
      else if (repeat) warnings.duplicateLinks++;
      else if (summary[from] || summary[to]) warnings.summaryLinks++;
      else if (wouldCreateCycle(graph, String(from), String(to), graphTasks)) warnings.loopLinks++;
      else {
        graph.push({ predecessorId: String(from), successorId: String(to) });
        const lag = link.lagUnit === '%' ? Math.max(-1000, Math.min(1000, link.lag)) : Math.max(-3650, Math.min(3650, link.lag));
        links.push({ from, to, type: link.type, lag, lagUnit: link.lagUnit });
      }
    }
  });
  return { tasks, links, warnings, unread };
}

/** A person's name as matched against the team: case, spacing, punctuation and the forms of alef aside. */
export const nameKey = (s: string) => fold(s.replace(/\s+/g, ' '));

function dedupePeople(people: { name: string; allocation: number }[]) {
  const seen = new Set<string>();
  return people.filter((p) => {
    const key = nameKey(p.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Reads a Microsoft Project XML file or an Excel workbook into an import plan, using the project's calendar for any durations the file gives only as dates. */
export function readPlanFile(bytes: Uint8Array, calendar: Calendar): ImportRead {
  const warnings = noWarnings();
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  let draft: DraftTask[];
  let unread: string[] = [];
  let source: 'project' | 'excel';
  if (zip) {
    const read = readXlsx(bytes);
    if (!read.ok) return { ok: false, error: read.reason === 'too_large' ? 'tooMany' : 'unreadable' };
    const units = { minutesPerDay: 480, daysPerWeek: calendar.workingWeekdays.length || 5, daysPerMonth: 20 };
    const sheets = draftFromSheets(read.sheets, units, warnings);
    if (sheets === 'noTaskColumn') return { ok: false, error: 'noTaskColumn' };
    ({ tasks: draft, unread } = sheets);
    source = 'excel';
  } else if (looksLikeMspdi(bytes)) {
    const read = readMspdi(bytes);
    if (!read.ok) return { ok: false, error: 'unreadable' };
    draft = draftFromProject(read.project);
    source = 'project';
  } else return { ok: false, error: 'unsupported' };
  draft = draft.filter((t) => {
    if (t.name.trim()) return true;
    warnings.skippedRows++;
    return false;
  });
  if (draft.length === 0) return { ok: false, error: 'noTasks' };
  if (draft.length > MAX_IMPORT_TASKS) return { ok: false, error: 'tooMany' };
  return { ok: true, plan: planFromDraft(draft, calendar, warnings, unread), source };
}

/** The most text one paste may hold: far more than 2,000 rows of a plan need. */
export const MAX_PASTE_CHARS = 2_000_000;

/**
 * Rows of cells from text copied out of a spreadsheet: tabs between cells, a line per row. A cell
 * holding a tab, a line break or a quote comes wrapped in quotes, with its quotes doubled, as Excel
 * and Google Sheets write it.
 */
export function pastedRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let atStart = true;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
      continue;
    }
    if (c === '"' && atStart) {
      quoted = true;
      atStart = false;
    } else if (c === '\t') {
      row.push(cell);
      cell = '';
      atStart = true;
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      atStart = true;
    } else {
      cell += c;
      atStart = false;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** The heading Almodeer gives a pasted column it recognised, as an Excel heading would name it. */
const SNIFFED: Partial<Record<Column, string>> = { name: 'Name', duration: 'Duration', start: 'Start', finish: 'Finish', people: 'Resource Names', percent: '% Complete' };

/**
 * What each column of rows pasted without a heading holds: the first column of words is the task
 * name, a column of durations ("5", "3 days") the duration, the first and second columns of dates
 * the start and finish, a column of percentages the progress, and a column naming people in the
 * team who works on it. A column of numbers before the names (row numbers) and anything else is left out.
 */
function sniffColumns(rows: string[][], units: Units, team: ReadonlySet<string>): (Column | null)[] {
  const width = Math.max(...rows.map((r) => r.length));
  const out: (Column | null)[] = [];
  let dates = 0;
  for (let c = 0; c < width; c++) {
    const values = rows.map((r) => (r[c] ?? '').trim()).filter((v) => v !== '');
    const all = (test: (v: string) => boolean) => values.length > 0 && values.every(test);
    const named = !out.includes('name');
    let column: Column | null = null;
    if (values.length === 0) column = null;
    else if (all((v) => cellDate(v) !== null)) column = dates++ === 0 ? 'start' : dates === 2 ? 'finish' : null;
    else if (all((v) => /^\s*\d+(\.\d+)?\s*%\s*$/.test(toAscii(v)))) column = 'percent';
    else if (all((v) => /^\d+$/.test(toAscii(v))) && named) column = null;
    else if (all((v) => durationDays(v, units) !== null)) column = out.includes('duration') ? null : 'duration';
    else if (!named && all((v) => peopleIn(v).every((p) => team.has(nameKey(p.name))))) column = out.includes('people') ? null : 'people';
    else if (named) column = 'name';
    out.push(column);
  }
  return out;
}

/**
 * Reads rows pasted from a spreadsheet into an import plan (UX-60), so they are added the way an
 * imported file's tasks are. With a heading row, the columns are read as an Excel file's are;
 * without one, each column is recognised by what it holds. `team` is the names of the project's people.
 */
export function readPastedPlan(text: string, calendar: Calendar, team: readonly string[]): ImportRead {
  if (text.length > MAX_PASTE_CHARS) return { ok: false, error: 'tooMany' };
  const rows = pastedRows(text);
  if (rows.length === 0) return { ok: false, error: 'noTasks' };
  if (rows.length > MAX_IMPORT_TASKS + 1) return { ok: false, error: 'tooMany' };
  const units = { minutesPerDay: 480, daysPerWeek: calendar.workingWeekdays.length || 5, daysPerMonth: 20 };
  const cells = (r: string[]): ReadCell[] => r.map((value) => ({ value, indent: 0 }));
  // Only the first row can be a heading: a task further down named "Task" is still a task.
  const headed = findHeading({ name: '', rows: [cells(rows[0]!)] }) !== null;
  const heading = headed ? [] : [sniffColumns(rows, units, new Set(team.map(nameKey))).map((c) => ({ value: c ? (SNIFFED[c] ?? '') : '', indent: 0 }))];
  if (!headed && !heading[0]!.some((cell) => cell.value === SNIFFED.name)) return { ok: false, error: 'noTaskColumn' };
  const warnings = noWarnings();
  const sheet = draftFromSheets([{ name: '', rows: [...heading, ...rows.map(cells)] }], units, warnings);
  if (sheet === 'noTaskColumn') return { ok: false, error: 'noTaskColumn' };
  const { tasks: draft, unread } = sheet;
  if (draft.length === 0) return { ok: false, error: 'noTasks' };
  if (draft.length > MAX_IMPORT_TASKS) return { ok: false, error: 'tooMany' };
  return { ok: true, plan: planFromDraft(draft, calendar, warnings, unread), source: 'excel' };
}

// ---------------------------------------------------------------------------------------------
// Against the project: who is in the team, which starts are kept, and the plan the import makes.

/** Checks an import plan sent back by the app as strictly as the plan's own edits would. */
export function checkImportPlan(plan: ImportPlan): boolean {
  const { tasks, links } = plan;
  let before = 0;
  for (const t of tasks) {
    if (t.level > before + 1) return false;
    before = t.level;
    if (t.manual && !t.start) return false;
    if ((t.constraint.type === 'ASAP' || t.constraint.type === 'ALAP') !== (t.constraint.date === null)) return false;
  }
  const summary = tasks.map((t, i) => i + 1 < tasks.length && tasks[i + 1]!.level > t.level);
  const parents: (number | null)[] = [];
  const stack: number[] = [];
  tasks.forEach((t, i) => {
    stack.length = t.level - 1;
    parents.push(t.level > 1 ? stack[t.level - 2]! : null);
    stack[t.level - 1] = i;
  });
  const graphTasks = tasks.map((_, i) => ({ id: String(i), parentId: parents[i] === null ? null : String(parents[i]) }));
  const graph: { predecessorId: string; successorId: string }[] = [];
  const pairs = new Set<string>();
  for (const l of links) {
    if (l.from >= tasks.length || l.to >= tasks.length || summary[l.from] || summary[l.to]) return false;
    if (l.lagUnit === '%' && Math.abs(l.lag) > 1000) return false;
    const key = `${l.from}:${l.to}`;
    if (pairs.has(key) || wouldCreateCycle(graph, String(l.from), String(l.to), graphTasks)) return false;
    pairs.add(key);
    graph.push({ predecessorId: String(l.from), successorId: String(l.to) });
  }
  return true;
}

export interface ImportRow {
  parent: number | null;
  /** Among its siblings in the import, from 0. */
  order: number;
  summary: boolean;
  name: string;
  duration: number;
  mode: 'auto' | 'manual';
  manualStart: string | null;
  constraintType: ConstraintType;
  constraintDate: string | null;
  deadline: string | null;
  percent: number;
  status: TaskStatus;
  notes: string | null;
  assignees: { personId: string; allocation: number }[];
}

export interface ResolvedImport {
  rows: ImportRow[];
  links: ImportLink[];
  people: { inTeam: string[]; notInTeam: string[] };
  /** Tasks that wait for nothing and keep the file's later start as "start no earlier than". */
  keptStarts: number;
  /** Tasks with no date of their own and nothing before them, which start from today because the project is under way. */
  fromToday: number;
}

const statusOf = (percent: number): TaskStatus => (percent >= 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started');

/** What the import would write into this project: the rows in order, with people matched to the team by name. */
export function resolveImport(plan: ImportPlan, data: PlanData, projectStart: string, today: string): ResolvedImport {
  const team = new Map<string, { id: string; name: string }>();
  for (const p of data.people) if (!team.has(nameKey(p.name))) team.set(nameKey(p.name), { id: p.id, name: p.name });
  const inTeam = new Map<string, string>();
  const notInTeam = new Map<string, string>();
  const waits = new Set(plan.links.map((l) => l.to));
  const summary = plan.tasks.map((t, i) => i + 1 < plan.tasks.length && plan.tasks[i + 1]!.level > t.level);
  const stack: number[] = [];
  const orders = new Map<number | null, number>();
  let keptStarts = 0;
  let fromToday = 0;
  const rows = plan.tasks.map((t, i): ImportRow => {
    stack.length = t.level - 1;
    const parent = t.level > 1 ? stack[t.level - 2]! : null;
    stack[t.level - 1] = i;
    const order = orders.get(parent) ?? 0;
    orders.set(parent, order + 1);
    const assignees: { personId: string; allocation: number }[] = [];
    for (const p of t.people) {
      const key = nameKey(p.name);
      const person = team.get(key);
      if (person) {
        inTeam.set(key, person.name);
        if (!summary[i] && !assignees.some((a) => a.personId === person.id)) assignees.push({ personId: person.id, allocation: p.allocation });
      } else if (!notInTeam.has(key)) notInTeam.set(key, p.name);
    }
    let constraint = { type: t.constraint.type, date: t.constraint.date };
    const manual = !summary[i] && t.manual && t.start !== null;
    // Without links into it, a task would start with the project; the file's later start is kept instead.
    if (!summary[i] && !manual && constraint.type === 'ASAP' && !waits.has(i) && t.start && t.start > projectStart) {
      constraint = { type: 'SNET', date: t.start };
      keptStarts++;
    }
    // Work nobody has begun, with no date and nothing before it, would start with the project too, and come in late. It starts from today, as a task added by hand does.
    if (!summary[i] && constraint.type === 'ASAP' && !waits.has(i) && !t.start && t.percent === 0 && today > projectStart) {
      constraint = { type: 'SNET', date: today };
      fromToday++;
    }
    if (summary[i]) constraint = { type: 'ASAP', date: null };
    const percent = summary[i] ? 0 : t.percent;
    return {
      parent,
      order,
      summary: summary[i]!,
      name: t.name,
      duration: summary[i] ? 1 : t.duration,
      mode: manual ? 'manual' : 'auto',
      manualStart: manual ? t.start : null,
      constraintType: constraint.type,
      constraintDate: constraint.date,
      deadline: t.deadline,
      percent,
      status: statusOf(percent),
      notes: t.notes,
      assignees,
    };
  });
  return { rows, links: plan.links, people: { inTeam: [...inTeam.values()], notInTeam: [...notInTeam.values()] }, keptStarts, fromToday };
}

/** Where the import's rows go: top-level rows after the plan's last, the rest in order under their summary task. */
export function importPositions(rows: readonly ImportRow[], lastTopPosition: number | null): number[] {
  const first = lastTopPosition === null ? 0 : lastTopPosition + POSITION_GAP;
  return rows.map((r) => (r.parent === null ? first + r.order * POSITION_GAP : r.order * POSITION_GAP));
}

export interface ImportPreview {
  counts: { tasks: number; summaries: number; milestones: number; links: number; people: number };
  fileDates: { start: string; finish: string } | null;
  /** Where the plan's own work ends now, and with these rows (`PlanSnapshot.planEnd`); `before` is null while it holds no work, only the contract's milestones. */
  finish: { before: string | null; after: string };
  keptStarts: number;
  fromToday: number;
  progress: number;
  people: { inTeam: string[]; notInTeam: string[] };
  tasks: { name: string; level: number; summary: boolean; milestone: boolean; duration: number; start: string; finish: string; people: string[] }[];
  more: number;
  warnings: Warnings;
  unread: string[];
}

/**
 * The plan as it would be with the import added, computed the same way the plan screen computes it.
 * The rows go after the plan's last task, or right after the task `afterTaskId` (rows pasted there).
 */
export function previewImport(plan: ImportPlan, data: PlanData, today: string, afterTaskId: string | null = null): ImportPreview {
  const before = computePlan(data, today).snapshot;
  const resolved = resolveImport(plan, data, before.projectStart, today);
  const anchor = afterTaskId === null ? undefined : data.tasks.find((t) => t.id === afterTaskId);
  const parentId = anchor?.parent_id ?? null;
  const tops = data.tasks.filter((t) => t.parent_id === null).map((t) => t.position);
  // Positions only order siblings, so rows after a task can stand anywhere below it for the preview.
  const positions = importPositions(resolved.rows, anchor ? anchor.position : tops.length > 0 ? Math.max(...tops) : null);
  const ids = resolved.rows.map((_, i) => `import:${i}`);
  const added: TaskRow[] = resolved.rows.map((r, i) => ({
    id: ids[i]!,
    parent_id: r.parent === null ? parentId : ids[r.parent]!,
    position: positions[i]!,
    name: r.name,
    duration: r.duration,
    mode: r.mode,
    manual_start: r.manualStart,
    constraint_type: r.constraintType,
    constraint_date: r.constraintDate,
    deadline: r.deadline,
    deadline_source: null,
    alt_deadline: null,
    alt_deadline_source: null,
    percent_complete: r.percent,
    status: r.status,
    notes: r.notes,
    owed_to_party_id: null,
    version: 1,
    comments: 0,
    kind: 'task',
    in_sprints: false,
    planned_sprints: null,
    sprint_id: null,
    estimate: null,
    backlog_rank: null,
    release_id: null,
  }));
  const after = computePlan(
    {
      ...data,
      tasks: [...data.tasks, ...added],
      links: [
        ...data.links,
        ...resolved.links.map((l, i) => ({ id: `import-link:${i}`, predecessor_id: ids[l.from]!, successor_id: ids[l.to]!, type: l.type, lag: l.lag, lag_unit: l.lagUnit, version: 1 })),
      ],
      assignments: [...data.assignments, ...resolved.rows.flatMap((r, i) => r.assignees.map((a) => ({ task_id: ids[i]!, person_id: a.personId, allocation: a.allocation })))],
    },
    today,
  ).snapshot;
  const computed = new Map(after.tasks.map((t) => [t.id, t]));
  const names = new Map(data.people.map((p) => [p.id, p.name]));
  const starts = plan.tasks.map((t) => t.start).filter((d): d is string => d !== null).sort();
  const finishes = plan.tasks.map((t) => t.finish).filter((d): d is string => d !== null).sort();
  const named = new Set(plan.tasks.flatMap((t) => t.people.map((p) => nameKey(p.name))));
  return {
    counts: {
      tasks: plan.tasks.length,
      summaries: resolved.rows.filter((r) => r.summary).length,
      milestones: resolved.rows.filter((r) => !r.summary && r.duration === 0).length,
      links: plan.links.length,
      people: named.size,
    },
    fileDates: starts.length > 0 && finishes.length > 0 ? { start: starts[0]!, finish: finishes[finishes.length - 1]! } : null,
    finish: { before: before.tasks.some((t) => !t.summary && !t.milestone) ? before.planEnd.finish : null, after: after.planEnd.finish },
    keptStarts: resolved.keptStarts,
    fromToday: resolved.fromToday,
    progress: resolved.rows.filter((r) => !r.summary && r.percent > 0).length,
    people: resolved.people,
    tasks: resolved.rows.slice(0, PREVIEW_ROWS).map((r, i) => {
      const t = computed.get(ids[i]!)!;
      return {
        name: r.name,
        level: plan.tasks[i]!.level,
        summary: r.summary,
        milestone: !r.summary && r.duration === 0,
        duration: t.duration,
        start: t.start,
        finish: t.finish,
        people: r.assignees.map((a) => names.get(a.personId) ?? '').filter(Boolean),
      };
    }),
    more: Math.max(0, resolved.rows.length - PREVIEW_ROWS),
    warnings: plan.warnings,
    unread: plan.unread,
  };
}
