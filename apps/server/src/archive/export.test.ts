/**
 * A file's path in the archive export's ZIP (docs/knowledge-and-archive.md section 12): its name and its
 * extension both cleaned, so a name cannot reach outside its folder or carry characters a ZIP reader refuses.
 */
import { describe, expect, it } from 'vitest';
import { zipPath } from './export';

describe('a file’s path in the export', () => {
  it('cleans the extension as it cleans the name', () => {
    const used = new Set<string>();
    expect(zipPath('1 Initiating/Contracts', 'Agreement.pdf', used)).toBe('1 Initiating/Contracts/Agreement.pdf');
    expect(zipPath('1 Initiating/Contracts', 'report.pdf/../../../etc/passwd', used)).toMatch(/^1 Initiating\/Contracts\/[^/\\]+\.etcpasswd$/);
    expect(zipPath('1 Initiating/Contracts', 'notes.t:x\\t*?', used)).toBe('1 Initiating/Contracts/notes.txt');
    expect(zipPath('1 Initiating/Contracts', 'odd.\u0000', used)).toBe('1 Initiating/Contracts/odd');
    for (const path of used) expect(path.split('/').slice(2)).toHaveLength(1);
  });

  it('numbers a name already taken, its extension kept', () => {
    const used = new Set<string>();
    expect([zipPath('F', 'a.pdf', used), zipPath('F', 'a.pdf', used)]).toEqual(['F/a.pdf', 'F/a (2).pdf']);
  });
});
