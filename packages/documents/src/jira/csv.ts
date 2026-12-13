/**
 * Jira's "Export Excel CSV", with all fields or the current fields (docs/delivery-and-agile.md section
 * 16.1). A field that holds several values, such as Sprint, Fix versions, Labels or Comment, comes as
 * the same heading repeated, one value in each; repeated headings are read as one list, in order. A
 * custom field is headed "Custom field ({name})". UTF-8, with or without a byte-order mark.
 */
import { plainFromWiki } from './text';
import { ISSUE_KEY, MAX_JIRA_ISSUES, noLeftOut, type JiraFile, type JiraIssue, type JiraLink, type JiraRead } from './types';

/** Rows of cells from CSV text (RFC 4180): commas between cells, a quoted cell may hold commas, quotes doubled and line breaks. */
export function csvRows(text: string): string[][] | null {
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
    } else if (c === ',') {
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
  // A quote never closed means the file is cut short or is not CSV.
  if (quoted) return null;
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** A heading as compared: lower case, spaces made one. */
const fold = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Headings Jira writes for each field, in Cloud and in Data Center, folded. */
const FIELDS = {
  key: ['issue key'],
  id: ['issue id'],
  summary: ['summary'],
  type: ['issue type'],
  status: ['status'],
  parent: ['parent', 'parent id', 'parent key'],
  epicLink: ['custom field (epic link)', 'epic link'],
  sprint: ['sprint', 'custom field (sprint)'],
  fixVersion: ['fix versions', 'fix version/s', 'fix version'],
  storyPoints: ['custom field (story points)', 'custom field (story point estimate)', 'story points', 'story point estimate'],
  rank: ['custom field (rank)', 'rank'],
  assignee: ['assignee'],
  description: ['description'],
  resolved: ['resolved'],
  due: ['due date'],
  comment: ['comment', 'comments'],
  attachment: ['attachment', 'attachments'],
  labels: ['labels', 'label'],
  components: ['component/s', 'components', 'component'],
  priority: ['priority'],
  timeTracking: ['original estimate', 'remaining estimate', 'time spent', 'log work', 'σ original estimate', 'σ remaining estimate', 'σ time spent'],
  watchers: ['watchers'],
} as const;
type Field = keyof typeof FIELDS;

const LINK_HEADING = /^(inward|outward) issue link \((.+)\)$/;

export function readJiraCsv(text: string): JiraRead {
  const rows = csvRows(text.replace(/^﻿/, ''));
  if (!rows) return { ok: false, reason: 'unreadable' };
  if (rows.length === 0) return { ok: false, reason: 'noIssues' };
  const headings = rows[0]!.map(fold);
  const columns = new Map<Field, number[]>();
  const links: { column: number; direction: 'inward' | 'outward'; type: string }[] = [];
  headings.forEach((h, c) => {
    const field = (Object.keys(FIELDS) as Field[]).find((f) => (FIELDS[f] as readonly string[]).includes(h));
    if (field) columns.set(field, [...(columns.get(field) ?? []), c]);
    const link = LINK_HEADING.exec(h);
    // The type's name as the file writes it, not folded.
    if (link) links.push({ column: c, direction: link[1] as 'inward' | 'outward', type: rows[0]![c]!.trim().replace(/^.*\((.+)\)\s*$/, '$1') });
  });
  if (!columns.has('key') || !columns.has('summary')) return { ok: false, reason: 'notJira' };
  if (rows.length - 1 > MAX_JIRA_ISSUES) return { ok: false, reason: 'tooMany' };

  const issues: JiraIssue[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const all = (field: Field) => (columns.get(field) ?? []).map((c) => (row[c] ?? '').trim()).filter((v) => v !== '');
    const one = (field: Field) => all(field)[0] ?? null;
    const key = one('key');
    if (!key || !ISSUE_KEY.test(key) || seen.has(key) || !one('summary')) {
      skipped++;
      continue;
    }
    seen.add(key);
    const issueLinks: JiraLink[] = links.flatMap((l) => {
      const value = (row[l.column] ?? '').trim();
      return value && ISSUE_KEY.test(value) ? [{ type: l.type, direction: l.direction, key: value }] : [];
    });
    const leftOut = noLeftOut();
    leftOut.comments = all('comment').length;
    leftOut.attachments = all('attachment').length;
    leftOut.labels = all('labels').flatMap((v) => v.split(/\s+/)).length;
    leftOut.components = all('components').length;
    leftOut.priorities = one('priority') ? 1 : 0;
    leftOut.timeTracking = all('timeTracking').length > 0 ? 1 : 0;
    leftOut.watchers = all('watchers').length;
    const assignee = one('assignee');
    issues.push({
      key,
      id: one('id'),
      summary: one('summary') ?? '',
      type: one('type') ?? '',
      status: one('status') ?? '',
      parent: one('parent'),
      epicLink: one('epicLink'),
      sprints: all('sprint'),
      fixVersions: all('fixVersion'),
      storyPoints: one('storyPoints'),
      rank: one('rank'),
      assignee: assignee && !assignee.includes('@') ? assignee : null,
      assigneeEmail: assignee && assignee.includes('@') ? assignee : null,
      description: plainFromWiki((columns.get('description') ?? []).map((c) => row[c] ?? '').find((v) => v.trim() !== '') ?? null),
      links: issueLinks,
      resolved: one('resolved'),
      due: one('due'),
      leftOut,
    });
  }
  if (issues.length === 0) return { ok: false, reason: 'noIssues' };
  const file: JiraFile = { format: 'csv', issues, skipped };
  return { ok: true, file };
}
