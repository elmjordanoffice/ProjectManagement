/**
 * A Jira export, CSV or XML, recognised by what it holds rather than by its name (docs/delivery-and-agile.md
 * section 16.3): a file that starts with "<" is read as the XML export, anything else as the CSV. Up to
 * 10 MB and 2,000 issues.
 */
import { readJiraCsv } from './csv';
import { readJiraXml } from './xml';
import { MAX_JIRA_BYTES, type JiraRead } from './types';

export function readJira(bytes: Uint8Array): JiraRead {
  if (bytes.length > MAX_JIRA_BYTES) return { ok: false, reason: 'tooLarge' };
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '');
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (text.includes('\u0000')) return { ok: false, reason: 'unreadable' };
  return /^\s*</.test(text) ? readJiraXml(text) : readJiraCsv(text);
}
