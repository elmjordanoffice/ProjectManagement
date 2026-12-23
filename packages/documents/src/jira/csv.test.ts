/**
 * The CSV reader (docs/delivery-and-agile.md section 16.1): repeated headings read as one list in
 * order, custom fields by their "Custom field ({name})" heading, quoted cells, and a byte-order mark
 * or none.
 */
import { describe, expect, it } from 'vitest';
import { csvRows, readJiraCsv } from './csv';
import type { JiraFile } from './types';

function read(text: string): JiraFile {
  const result = readJiraCsv(text);
  if (!result.ok) throw new Error(result.reason);
  return result.file;
}

describe('CSV cells', () => {
  it('reads quoted cells holding commas, doubled quotes and line breaks, with either line ending', () => {
    expect(csvRows('a,"b, c","say ""hi""",\r\n"two\nlines",x\n')).toEqual([
      ['a', 'b, c', 'say "hi"', ''],
      ['two\nlines', 'x'],
    ]);
  });

  it('leaves out blank rows and finds an unclosed quote', () => {
    expect(csvRows('a,b\n\n,\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
    expect(csvRows('a,"b\n')).toBeNull();
  });
});

describe('a Jira CSV export', () => {
  const head = 'Summary,Issue key,Issue id,Issue Type,Status,Sprint,Sprint,Sprint,Fix versions,Fix versions,Labels,Labels,Custom field (Story point estimate),Assignee';

  it('reads repeated headings as one list, in order, leaving out the empty ones', () => {
    const file = read(`${head}\nA story,ABC-1,100,Story,To Do,S1,,S3,1.0,1.1,one two,three,2.5,Dana Yassin\n`);
    expect(file.issues[0]).toMatchObject({ key: 'ABC-1', id: '100', sprints: ['S1', 'S3'], fixVersions: ['1.0', '1.1'], storyPoints: '2.5', assignee: 'Dana Yassin' });
    expect(file.issues[0]!.leftOut.labels).toBe(3);
  });

  it('reads the same with a byte-order mark or without one', () => {
    const plain = read(`${head}\nA story,ABC-1,100,Story,To Do,,,,,,,,,\n`);
    expect(read(`﻿${head}\nA story,ABC-1,100,Story,To Do,,,,,,,,,\n`)).toEqual(plain);
  });

  it('reads headings in any case and spacing, and the Data Center names of fields', () => {
    const file = read('summary,ISSUE KEY, Issue  Type ,Fix Version/s,Due Date,Component/s,Priority,Time Spent,Watchers\nA task,ABC-2,Task,2.0,01/Feb/27,Web,High,3h,Hana\n');
    expect(file.issues[0]).toMatchObject({ key: 'ABC-2', type: 'Task', fixVersions: ['2.0'], due: '01/Feb/27' });
    expect(file.issues[0]!.leftOut).toMatchObject({ components: 1, priorities: 1, timeTracking: 1, watchers: 1 });
  });

  it('reads links of every type from their headings, keeping the type’s name', () => {
    const file = read('Summary,Issue key,Outward issue link (Blocks),Inward issue link (Relates),Inward issue link (Relates)\nA,ABC-1,ABC-2,ABC-3,ABC-4\n');
    expect(file.issues[0]!.links).toEqual([
      { type: 'Blocks', direction: 'outward', key: 'ABC-2' },
      { type: 'Relates', direction: 'inward', key: 'ABC-3' },
      { type: 'Relates', direction: 'inward', key: 'ABC-4' },
    ]);
  });

  it('takes an assignee written as an email as an email', () => {
    expect(read('Summary,Issue key,Assignee\nA,ABC-1,nadia@supplier.example\n').issues[0]).toMatchObject({ assignee: null, assigneeEmail: 'nadia@supplier.example' });
  });

  it('skips rows with no key or summary, or a key read already, and counts them', () => {
    const file = read('Summary,Issue key\nFirst,ABC-1\nNo key,\nAgain,ABC-1\nNot a key,abc\n,ABC-3\nSecond,ABC-2\n');
    expect(file.issues.map((i) => i.key)).toEqual(['ABC-1', 'ABC-2']);
    expect(file.skipped).toBe(4);
  });

  it('skips and counts a key longer than the plan keeps, and reads the rest', () => {
    const long = `${'A'.repeat(60)}-1234`;
    const file = read(`Summary,Issue key\nFirst,ABC-1\nToo long,${long}\nSecond,${'B'.repeat(59)}-1234\n`);
    expect(file.issues.map((i) => i.key)).toEqual(['ABC-1', `${'B'.repeat(59)}-1234`]);
    expect(file.skipped).toBe(1);
  });

  it('removes the wiki markup from a description', () => {
    const file = read('Summary,Issue key,Description\nA,ABC-1,"h2. What\n*Bold* and _italic_, a [link|https://x.example] and {{code}}.\n# first\n# second\n{quote}Said once.{quote}\n!shot.png|thumbnail!"\n');
    expect(file.issues[0]!.description).toBe('What\nBold and italic, a link and code.\n- first\n- second\nSaid once.');
  });
});
