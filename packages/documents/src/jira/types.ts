/**
 * What Almodeer reads from a Jira export (docs/delivery-and-agile.md section 16.1): one shape for the
 * CSV and the XML, each field as the file writes it. Turning it into backlog items, against a
 * project's columns, releases and people, is the server's job.
 */

/** The largest file read, and the most issues brought in from one, as for the import from Microsoft Project and Excel. */
export const MAX_JIRA_BYTES = 10 * 1024 * 1024;
export const MAX_JIRA_ISSUES = 2000;

/** A link Jira holds between two issues, seen from the issue it is written on. */
export interface JiraLink {
  /** The link type's name, such as "Blocks" or "Relates". */
  type: string;
  /** Outward: this issue blocks `key`. Inward: this issue is blocked by `key`. */
  direction: 'outward' | 'inward';
  key: string;
}

/** What an issue holds that the import leaves out, counted (section 16.2). */
export interface JiraLeftOut {
  comments: number;
  attachments: number;
  labels: number;
  components: number;
  /** Issues that name a priority. */
  priorities: number;
  /** Issues with an estimate, remaining time or time logged: Almodeer logs no time (D1). */
  timeTracking: number;
  watchers: number;
}

export interface JiraIssue {
  /** The issue key, such as WGA-12. */
  key: string;
  /** Jira's own number for the issue, which a parent may be named by. */
  id: string | null;
  summary: string;
  /** The issue type as written: Epic, Story, Bug, Task, Sub-task, or another. */
  type: string;
  status: string;
  /** The parent as the file names it, by key or by id: a sub-task's issue, or an epic. */
  parent: string | null;
  /** The epic as the "Epic Link" field names it, by key. */
  epicLink: string | null;
  /** Each sprint the issue was in, in order; the last is its current or latest. */
  sprints: string[];
  fixVersions: string[];
  /** "Story Points" or "Story point estimate", as written. */
  storyPoints: string | null;
  rank: string | null;
  assignee: string | null;
  assigneeEmail: string | null;
  /** The description as plain text, Jira's formatting marks removed. */
  description: string | null;
  links: JiraLink[];
  /** The day it was resolved and the day it is due, as written; the server reads them as dates. */
  resolved: string | null;
  due: string | null;
  leftOut: JiraLeftOut;
}

export interface JiraFile {
  format: 'csv' | 'xml';
  issues: JiraIssue[];
  /** Rows or items with no issue key or summary, or a key already read earlier in the file. */
  skipped: number;
}

export type JiraRefusal = 'tooLarge' | 'tooMany' | 'unreadable' | 'notJira' | 'noIssues';
export type JiraRead = { ok: true; file: JiraFile } | { ok: false; reason: JiraRefusal };

export const noLeftOut = (): JiraLeftOut => ({ comments: 0, attachments: 0, labels: 0, components: 0, priorities: 0, timeTracking: 0, watchers: 0 });

/**
 * An issue key: a project key of capitals, digits or underscores, a hyphen and a number, 64 characters
 * at most, as the plan keeps it (migration 0055). A longer one is skipped and counted, never refused.
 */
export const ISSUE_KEY = /^(?=.{1,64}$)[A-Z][A-Z0-9_]*-\d+$/;
