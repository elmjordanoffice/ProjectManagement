/**
 * The XML reader (docs/delivery-and-agile.md section 16.1): Jira's RSS export, one `item` per issue, its
 * custom fields under `customfields` by name, its description as escaped HTML; and how Jira's dates read.
 */
import { describe, expect, it } from 'vitest';
import { jiraDay, plainFromHtml, plainFromWiki } from './text';
import { readJiraXml } from './xml';
import type { JiraFile } from './types';

function read(text: string): JiraFile {
  const result = readJiraXml(text);
  if (!result.ok) throw new Error(result.reason);
  return result.file;
}

const item = (inner: string) => `<?xml version="1.0" encoding="UTF-8"?><rss version="0.92"><channel><title>Jira</title><item>${inner}</item></channel></rss>`;

describe('a Jira XML export', () => {
  it('reads an issue’s fields, its custom fields by name and its links', () => {
    const file = read(
      item(`<key id="77">ABC-7</key><summary>Pay &amp; collect</summary><type>Task</type><status>In Progress</status>
        <assignee username="nadia@supplier.example">Nadia Haroun</assignee><fixVersion>1.0</fixVersion><fixVersion>1.1</fixVersion>
        <component>Web</component><priority>High</priority><timespent seconds="3600">1 hour</timespent><watches>2</watches>
        <issuelinks><issuelinktype id="1"><name>Relates</name><inwardlinks description="relates to"><issuelink><issuekey id="5">ABC-5</issuekey></issuelink></inwardlinks></issuelinktype></issuelinks>
        <customfields>
          <customfield id="customfield_1" key="float"><customfieldname>Story point estimate</customfieldname><customfieldvalues><customfieldvalue>13</customfieldvalue></customfieldvalues></customfield>
          <customfield id="customfield_2" key="sprint"><customfieldname>Sprint</customfieldname><customfieldvalues><customfieldvalue id="1">S1</customfieldvalue><customfieldvalue id="2">S2</customfieldvalue></customfieldvalues></customfield>
        </customfields>`),
    );
    expect(file.issues[0]).toMatchObject({
      key: 'ABC-7',
      id: '77',
      summary: 'Pay & collect',
      type: 'Task',
      status: 'In Progress',
      assignee: 'Nadia Haroun',
      assigneeEmail: 'nadia@supplier.example',
      fixVersions: ['1.0', '1.1'],
      storyPoints: '13',
      sprints: ['S1', 'S2'],
      links: [{ type: 'Relates', direction: 'inward', key: 'ABC-5' }],
    });
    expect(file.issues[0]!.leftOut).toMatchObject({ components: 1, priorities: 1, timeTracking: 1, watchers: 2 });
  });

  it('reads an unassigned issue as having no one', () => {
    expect(read(item('<key>ABC-1</key><summary>A</summary><assignee accountid="-1">Unassigned</assignee>')).issues[0]).toMatchObject({ assignee: null, assigneeEmail: null });
  });

  it('turns the description’s escaped HTML into plain text', () => {
    const file = read(item('<key>ABC-1</key><summary>A</summary><description>&lt;p&gt;One &amp;amp; two&lt;br/&gt;three&lt;/p&gt;&lt;ol&gt;&lt;li&gt;first&lt;/li&gt;&lt;/ol&gt;</description>'));
    expect(file.issues[0]!.description).toBe('One & two\nthree\n- first');
  });

  it('is not Jira without its RSS channel', () => {
    expect(readJiraXml('<feed><entry/></feed>')).toEqual({ ok: false, reason: 'notJira' });
  });
});

describe('plain text from Jira’s markup', () => {
  it('keeps the words and drops the marks', () => {
    expect(plainFromWiki('h1. Title\n|| a || b ||\n| 1 | 2 |\nsome -struck- +under+ text, not a-hyphen')).toBe('Title\na | b\n1 | 2\nsome struck under text, not a-hyphen');
    expect(plainFromHtml('<h2>Title</h2><table><tr><td>1</td><td>2</td></tr></table><p>A&nbsp;b &#x2014; c</p>')).toBe('Title\n1 | 2\nA b — c');
    expect(plainFromWiki('   ')).toBeNull();
    expect(plainFromHtml('<p></p>')).toBeNull();
  });
});

describe('Jira’s dates', () => {
  it('reads the CSV’s and the XML’s own forms, and plain ones, as the day written', () => {
    expect(jiraDay('21/Oct/26 4:15 PM')).toBe('2026-10-21');
    expect(jiraDay('7/Oct/2026')).toBe('2026-10-07');
    expect(jiraDay('Wed, 21 Oct 2026 16:15:00 +0300')).toBe('2026-10-21');
    expect(jiraDay('2027-04-30')).toBe('2027-04-30');
    expect(jiraDay('2027-04-30T23:00:00.000+0300')).toBe('2027-04-30');
    expect(jiraDay('30 April 2027')).toBe('2027-04-30');
    expect(jiraDay('Apr 30, 2027')).toBe('2027-04-30');
  });

  it('leaves a date in numbers only, and anything else, unread', () => {
    expect(jiraDay('03/04/27')).toBeNull();
    expect(jiraDay('31/Feb/27')).toBeNull();
    expect(jiraDay('next week')).toBeNull();
    expect(jiraDay('')).toBeNull();
  });
});
