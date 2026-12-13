/**
 * The two hand-made Jira fixtures (docs/delivery-and-agile.md section 22.2) read the same: 24 issues,
 * WGA-1 to WGA-24, with every detail the section lists, whether from the CSV's repeated headings or the
 * XML's custom fields. And the limits and refusals of section 16.1.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readJira } from './read';
import { jiraDay } from './text';
import { MAX_JIRA_BYTES, type JiraFile } from './types';

const fixtures = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../apps/e2e/fixtures/jira');
const bytes = (name: string) => new Uint8Array(readFileSync(path.join(fixtures, name)));
const utf8 = (text: string) => new TextEncoder().encode(text);

function read(name: string): JiraFile {
  const result = readJira(bytes(name));
  if (!result.ok) throw new Error(`${name}: ${result.reason}`);
  return result.file;
}

const csv = read('wadi-ghaim-jira.csv');
const xml = read('wadi-ghaim-jira.xml');

describe.each([
  ['CSV', csv],
  ['XML', xml],
])('the %s fixture', (format, file) => {
  const sum = (pick: (i: JiraFile['issues'][number]) => number) => file.issues.reduce((n, i) => n + pick(i), 0);
  const of = (key: string) => file.issues.find((i) => i.key === key)!;

  it('holds 24 issues, WGA-1 to WGA-24, in order: 3 epics, 15 stories, 4 bugs and 2 sub-tasks', () => {
    expect(file.format).toBe(format.toLowerCase());
    expect(file.issues.map((i) => i.key)).toEqual(Array.from({ length: 24 }, (_, n) => `WGA-${n + 1}`));
    const types = new Map<string, number>();
    for (const i of file.issues) types.set(i.type, (types.get(i.type) ?? 0) + 1);
    expect(Object.fromEntries(types)).toEqual({ Epic: 3, Story: 15, Bug: 4, 'Sub-task': 2 });
    expect(file.issues.filter((i) => i.type === 'Epic').map((i) => i.summary)).toEqual(['Loyalty points', 'Reminders', 'Branch finder']);
    expect(file.skipped).toBe(0);
  });

  it('has the five statuses, Waiting for client on one issue', () => {
    expect([...new Set(file.issues.map((i) => i.status))].sort()).toEqual(['Done', 'In Progress', 'In Review', 'To Do', 'Waiting for client']);
    expect(file.issues.filter((i) => i.status === 'Waiting for client').map((i) => i.key)).toEqual(['WGA-12']);
  });

  it('reads Sprint twice on 6 issues, in order, and fix version 2.1 on 10', () => {
    const twice = file.issues.filter((i) => i.sprints.length === 2);
    expect(twice.map((i) => i.key)).toEqual(['WGA-6', 'WGA-8', 'WGA-10', 'WGA-12', 'WGA-14', 'WGA-18']);
    for (const i of twice) expect(i.sprints).toEqual(['WGA Sprint 7', 'WGA Sprint 8']);
    expect(file.issues.filter((i) => i.fixVersions.includes('2.1'))).toHaveLength(10);
    expect(file.issues.every((i) => i.fixVersions.length <= 1)).toBe(true);
  });

  it('keeps the estimates as written, one story at 0.5', () => {
    expect(of('WGA-8').storyPoints).toBe('0.5');
    expect(file.issues.filter((i) => i.storyPoints === '0.5')).toHaveLength(1);
    expect(file.issues.filter((i) => i.type === 'Epic' || i.type === 'Sub-task').every((i) => i.storyPoints === null)).toBe(true);
  });

  it('names Nadia Haroun on two issues, a Rank on every issue, and the epics and parents by key or by id', () => {
    expect(file.issues.filter((i) => i.assignee === 'Nadia Haroun').map((i) => i.key)).toEqual(['WGA-10', 'WGA-11']);
    expect(of('WGA-7').assignee).toBeNull();
    expect(file.issues.every((i) => i.rank !== null)).toBe(true);
    expect(of('WGA-11').rank! < of('WGA-10').rank!).toBe(true);
    expect(of('WGA-4').epicLink).toBe('WGA-1');
    expect(of('WGA-22').epicLink).toBeNull();
    // The CSV names a sub-task's parent by Jira's number, the XML by its key.
    expect(of('WGA-23').parent).toBe(format === 'CSV' ? '10106' : 'WGA-6');
    expect(of('WGA-6').id).toBe('10106');
  });

  it('reads the one "Blocks" link from both ends', () => {
    expect(of('WGA-14').links).toEqual([{ type: 'Blocks', direction: 'outward', key: 'WGA-16' }]);
    expect(of('WGA-16').links).toEqual([{ type: 'Blocks', direction: 'inward', key: 'WGA-14' }]);
    expect(sum((i) => i.links.length)).toBe(2);
  });

  it('dates the done issues resolved, and two issues due', () => {
    const done = file.issues.filter((i) => i.status === 'Done');
    expect(done.map((i) => i.key)).toEqual(['WGA-4', 'WGA-5', 'WGA-9', 'WGA-18', 'WGA-19', 'WGA-24']);
    expect(done.map((i) => jiraDay(i.resolved))).toEqual(['2026-10-07', '2026-10-08', '2026-10-06', '2026-10-21', '2026-10-20', '2026-10-19']);
    expect(file.issues.filter((i) => i.status !== 'Done').every((i) => i.resolved === null)).toBe(true);
    expect(file.issues.filter((i) => i.due !== null).map((i) => [i.key, jiraDay(i.due)])).toEqual([
      ['WGA-6', '2027-04-30'],
      ['WGA-14', '2027-05-15'],
    ]);
  });

  it('counts 12 comments, 3 attachments and 40 labels, and nothing else to leave out', () => {
    expect(sum((i) => i.leftOut.comments)).toBe(12);
    expect(sum((i) => i.leftOut.attachments)).toBe(3);
    expect(sum((i) => i.leftOut.labels)).toBe(40);
    expect(sum((i) => i.leftOut.components + i.leftOut.priorities + i.leftOut.timeTracking + i.leftOut.watchers)).toBe(0);
  });
});

describe('the CSV and the XML give the same issues', () => {
  it('field by field, but for how a parent is named and how a date is written', () => {
    const same = (f: JiraFile) =>
      f.issues.map(({ parent, resolved, due, ...rest }) => ({
        ...rest,
        parent: parent && /^\d+$/.test(parent) ? f.issues.find((i) => i.id === parent)?.key : parent,
        resolved: jiraDay(resolved),
        due: jiraDay(due),
      }));
    expect(same(csv)).toEqual(same(xml));
  });

  it('with the descriptions as the same plain text, Jira’s formatting marks removed', () => {
    expect(csv.issues.find((i) => i.key === 'WGA-4')!.description).toBe(
      'As a patient, I earn one point for every riyal of a refill.\nRules\n- Points are whole numbers.\n- A cancelled refill takes its points back.',
    );
    expect(xml.issues.find((i) => i.key === 'WGA-21')!.description).toBe('Steps: open the branch finder after 10 pm. The Al Rawda branch shows as open.');
    expect(xml.issues.find((i) => i.key === 'WGA-12')!.description).toContain('a family member\'s refills');
  });
});

describe('what it refuses', () => {
  it('a file over 10 MB, before reading it', () => {
    expect(readJira(new Uint8Array(MAX_JIRA_BYTES + 1))).toEqual({ ok: false, reason: 'tooLarge' });
  });

  it('more than 2,000 issues, in either format', () => {
    const rows = Array.from({ length: 2001 }, (_, n) => `Issue ${n + 1},WGA-${n + 1},Story,To Do`).join('\n');
    expect(readJira(utf8(`Summary,Issue key,Issue Type,Status\n${rows}`))).toEqual({ ok: false, reason: 'tooMany' });
    const items = Array.from({ length: 2001 }, (_, n) => `<item><key id="${n}">WGA-${n + 1}</key><summary>Issue</summary></item>`).join('');
    expect(readJira(utf8(`<rss version="0.92"><channel>${items}</channel></rss>`))).toEqual({ ok: false, reason: 'tooMany' });
  });

  it('an XML document that declares entities', () => {
    const bomb = '<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;">]><rss><channel><item><key>WGA-1</key><summary>&b;</summary></item></channel></rss>';
    expect(readJira(utf8(bomb))).toEqual({ ok: false, reason: 'unreadable' });
  });

  it('a file that is not a Jira export, broken XML, and bytes that are not text', () => {
    expect(readJira(utf8('Task,Duration\nDesign,5\n'))).toEqual({ ok: false, reason: 'notJira' });
    expect(readJira(utf8('<?xml version="1.0"?><Project xmlns="http://schemas.microsoft.com/project"><Tasks/></Project>'))).toEqual({ ok: false, reason: 'notJira' });
    expect(readJira(utf8('<rss><channel><item><key>WGA-1</key></channel></rss>'))).toEqual({ ok: false, reason: 'unreadable' });
    expect(readJira(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe, 0x00, 0x81]))).toEqual({ ok: false, reason: 'unreadable' });
    expect(readJira(utf8('Summary,Issue key\n"An unclosed quote,WGA-1\n'))).toEqual({ ok: false, reason: 'unreadable' });
  });

  it('an export with no issue in it', () => {
    expect(readJira(utf8('Summary,Issue key,Issue Type\n'))).toEqual({ ok: false, reason: 'noIssues' });
    expect(readJira(utf8('<rss version="0.92"><channel><title>Jira</title></channel></rss>'))).toEqual({ ok: false, reason: 'noIssues' });
  });
});
