/**
 * Jira's "Export XML" (docs/delivery-and-agile.md section 16.1): an RSS document of a search's results,
 * one `item` per issue with its fields as elements and its custom fields under `customfields`, each
 * with its name and values. A description is HTML, written as escaped text. A document that declares
 * entities is refused, as the Microsoft Project reader refuses one: Jira never writes one, and an
 * entity can expand without limit.
 */
import { XMLParser } from 'fast-xml-parser';
import { plainFromHtml } from './text';
import { ISSUE_KEY, MAX_JIRA_ISSUES, noLeftOut, type JiraIssue, type JiraLink, type JiraRead } from './types';

type X = Record<string, unknown>;

const LISTS = new Set(['item', 'customfield', 'customfieldvalue', 'issuelinktype', 'issuelink', 'outwardlinks', 'inwardlinks', 'comment', 'attachment', 'label', 'fixVersion', 'component', 'subtask']);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
  isArray: (name) => LISTS.has(name),
});

/** An element's text, whether it came as a string or with attributes beside it. */
function text(v: unknown): string | null {
  if (typeof v === 'string') return v.trim() === '' ? null : v.trim();
  if (typeof v === 'number') return String(v);
  if (v && typeof v === 'object' && '#text' in v) return text((v as X)['#text']);
  return null;
}
const attr = (v: unknown, name: string): string | null => (v && typeof v === 'object' ? text((v as X)[`@_${name}`]) : null);
const list = (v: unknown): X[] => (Array.isArray(v) ? v.filter((x): x is X => !!x && typeof x === 'object') : []);
/** The texts of a repeated element, each a string or an element with attributes. */
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter((t): t is string => t !== null) : []);
/** The child of a wrapper element, such as `labels` > `label`, which an empty wrapper reads as "". */
const inside = (parent: unknown, child: string): unknown => (parent && typeof parent === 'object' ? (parent as X)[child] : undefined);

/** A custom field's values by its name, folded: "story points", "sprint", "rank", "epic link". */
function customFields(item: X): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const field of list(inside(item.customfields, 'customfield'))) {
    const name = text(field.customfieldname);
    if (!name) continue;
    const values = texts(inside(field.customfieldvalues, 'customfieldvalue'));
    // A value can also come straight inside `customfieldvalues`, without its own element.
    const direct = text(field.customfieldvalues);
    out.set(name.trim().replace(/\s+/g, ' ').toLowerCase(), values.length > 0 ? values : direct ? [direct] : []);
  }
  return out;
}

function linksOf(item: X): JiraLink[] {
  const out: JiraLink[] = [];
  for (const type of list(inside(item.issuelinks, 'issuelinktype'))) {
    const name = text(type.name);
    if (!name) continue;
    for (const direction of ['outward', 'inward'] as const) {
      for (const side of list(type[`${direction}links`])) {
        for (const link of list(side.issuelink)) {
          const key = text(link.issuekey);
          if (key && ISSUE_KEY.test(key)) out.push({ type: name, direction, key });
        }
      }
    }
  }
  return out;
}

const TIME_TRACKING = ['timeoriginalestimate', 'timeestimate', 'timespent', 'aggregatetimeoriginalestimate', 'aggregatetimeestimate', 'aggregatetimespent'];

export function readJiraXml(source: string): JiraRead {
  // A document type can declare entities that expand without limit; Jira never writes one.
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) return { ok: false, reason: 'unreadable' };
  let root: X;
  try {
    root = parser.parse(source, true) as X;
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const channel = inside(root.rss, 'channel');
  if (!channel || typeof channel !== 'object') return { ok: false, reason: 'notJira' };
  const items = list((channel as X).item);
  if (items.length > MAX_JIRA_ISSUES) return { ok: false, reason: 'tooMany' };

  const issues: JiraIssue[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const item of items) {
    const key = text(item.key);
    if (!key || !ISSUE_KEY.test(key) || seen.has(key) || !text(item.summary)) {
      skipped++;
      continue;
    }
    seen.add(key);
    const custom = customFields(item);
    const field = (...names: string[]) => names.map((n) => custom.get(n)).find((v) => v && v.length > 0) ?? [];
    const assignee = item.assignee;
    // Jira writes "Unassigned" with the account -1 when nobody is.
    const unassigned = attr(assignee, 'accountid') === '-1' || attr(assignee, 'username') === '-1';
    const who = unassigned ? null : text(assignee);
    const account = attr(assignee, 'username') ?? attr(assignee, 'accountid') ?? attr(assignee, 'email');
    const leftOut = noLeftOut();
    leftOut.comments = list(inside(item.comments, 'comment')).length;
    leftOut.attachments = list(inside(item.attachments, 'attachment')).length;
    leftOut.labels = texts(inside(item.labels, 'label')).length;
    leftOut.components = texts(item.component).length;
    leftOut.priorities = text(item.priority) ? 1 : 0;
    leftOut.timeTracking = TIME_TRACKING.some((t) => text(item[t]) !== null) ? 1 : 0;
    leftOut.watchers = Number(text(item.watches) ?? 0) || 0;
    issues.push({
      key,
      id: attr(item.key, 'id'),
      summary: text(item.summary) ?? '',
      type: text(item.type) ?? '',
      status: text(item.status) ?? '',
      parent: text(item.parent),
      epicLink: field('epic link')[0] ?? null,
      sprints: field('sprint'),
      fixVersions: texts(item.fixVersion),
      storyPoints: field('story points', 'story point estimate')[0] ?? null,
      rank: field('rank')[0] ?? null,
      assignee: who && !who.includes('@') ? who : null,
      assigneeEmail: who?.includes('@') ? who : account?.includes('@') ? account : null,
      description: plainFromHtml(text(item.description)),
      links: linksOf(item),
      resolved: text(item.resolved),
      due: text(item.due),
      leftOut,
    });
  }
  if (issues.length === 0) return { ok: false, reason: 'noIssues' };
  return { ok: true, file: { format: 'xml', issues, skipped } };
}
