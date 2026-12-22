import { describe, expect, it } from 'vitest';
import { archiveCheckSentence, archiveGapLine, archivePhrase, archivedBanner, archivedProjectsSentence, fileSentence, filesSentence, keepingLine } from './archiveWords';
import { archiveAr } from './messages/archiveAr';
import { archiveEn } from './messages/archiveEn';

/** Every string of a message tree, with its key. */
function strings(tree: unknown, at = ''): [string, string][] {
  if (typeof tree === 'string') return [[at, tree]];
  if (tree && typeof tree === 'object') return Object.entries(tree).flatMap(([k, v]) => strings(v, at ? `${at}.${k}` : k));
  return [];
}

describe('the archive’s words', () => {
  it('has the same keys in English and Arabic', () => {
    expect(strings(archiveAr).map(([k]) => k).filter((k) => !/\.(zero|two|few|many)$/.test(k)).sort()).toEqual(strings(archiveEn).map(([k]) => k).filter((k) => !/\.(zero|two|few|many)$/.test(k)).sort());
  });

  it('counts in Arabic with the plural forms of section 2', () => {
    expect([1, 2, 3, 12, 100].map((n) => archivePhrase('ar', 'files', n))).toEqual(['ملف واحد', 'ملفان', '3 ملفات', '12 ملفًا', '100 ملف']);
    expect([1, 2, 3, 12, 100].map((n) => archivePhrase('ar', 'versions', n))).toEqual(['نسخة واحدة', 'نسختان', '3 نسخ', '12 نسخة', '100 نسخة']);
    expect([1, 2, 3, 12, 100].map((n) => archivePhrase('ar', 'tags', n))).toEqual(['وسم واحد', 'وسمان', '3 وسوم', '12 وسمًا', '100 وسم']);
    expect([1, 2, 3, 12, 100].map((n) => archivePhrase('ar', 'gaps', n))).toEqual(['ثغرة واحدة', 'ثغرتان', '3 ثغرات', '12 ثغرة', '100 ثغرة']);
    expect([1, 2, 3, 12, 100].map((n) => archivePhrase('ar', 'years', n))).toEqual(['سنة واحدة', 'سنتان', '3 سنوات', '12 سنة', '100 سنة']);
  });

  it('says each screen’s answer first, as section 3.2 writes it', () => {
    expect(filesSentence('en', { count: 17, waiting: 1, latestOn: '2026-11-03', manages: true })).toBe('17 files in the archive; 1 waits for you.');
    expect(filesSentence('en', { count: 11, waiting: 0, latestOn: '2026-11-03', manages: false })).toBe('11 files you can read; the latest added on 3 November 2026.');
    expect(filesSentence('en', { count: 0, waiting: 0, latestOn: null, manages: true })).toBe('No file here yet.');
    expect(fileSentence('en', { lifecycle: 'approved', on: '2027-03-10', version: 2, versions: 2 })).toBe('Approved on 10 March 2027; version 2 of 2.');
    expect(archiveCheckSentence('en', { met: 9, total: 10, gaps: 1 })).toBe('9 of 10 checks in place; 1 gap to close.');
    expect(archiveCheckSentence('en', { met: 10, total: 10, gaps: 0 })).toBe('All 10 checks are in place.');
    expect(archiveGapLine('en', 'signed_copy_missing', [{ label: 'CR-2' }])).toBe('CR-2 is signed, but its signed copy is not in the archive.');
    expect(archivedBanner('en', { on: '2027-03-10', by: 'Hana Aziz' })).toEqual({ readOnly: 'Read-only.', rest: 'Archived on 10 March 2027 · Hana Aziz.' });
    // A keeping period is spoken of only where the organisation has set one.
    expect(archivedProjectsSentence('en', { count: 1, past: 0, years: null })).toBe('1 project archived, kept until an owner deletes it.');
    expect(archivedProjectsSentence('en', { count: 3, past: 0, years: null })).toBe('3 projects archived, each kept until an owner deletes it.');
    expect(keepingLine('en', null)).toBe('Archived projects are kept until an owner deletes them.');
    expect(keepingLine('en', 5)).toBe('Archived projects are kept for 5 years; owners and admins are told when one passes it.');
    expect(archivedProjectsSentence('en', { count: 1, past: 1, years: 5 })).toBe('1 project archived, and it is past the keeping period.');
    expect(archivedProjectsSentence('en', { count: 1, past: 0, years: 5 })).toBe('1 project archived, and it is not past the keeping period.');
    expect(archivedProjectsSentence('en', { count: 3, past: 0, years: 5 })).toBe('3 projects archived; none past the keeping period.');
  });

  it('agrees the Arabic adjective with the count of archived projects', () => {
    expect(archivedProjectsSentence('ar', { count: 2, past: 0, years: null })).toBe('مشروعان مؤرشفان، محفوظان إلى أن يحذفهما أحد المالكين.');
    expect(keepingLine('ar', null)).toBe('تُحفظ المشاريع المؤرشفة إلى أن يحذفها أحد المالكين.');
    expect(keepingLine('ar', 5)).toBe('تُحفظ المشاريع المؤرشفة 5 سنوات، ويُبلَّغ المالكون والمسؤولون حين يتجاوزها أحدها.');
    expect(archivedProjectsSentence('ar', { count: 1, past: 0, years: 5 })).toBe('مشروع واحد مؤرشف، ولم يتجاوز مدة الحفظ.');
    expect(archivedProjectsSentence('ar', { count: 3, past: 0, years: 5 })).toBe('3 مشاريع مؤرشفة، لم يتجاوز أيٌّ منها مدة الحفظ.');
    expect(archivedProjectsSentence('ar', { count: 3, past: 1, years: 5 })).toBe('3 مشاريع مؤرشفة، تجاوز 1 منها مدة الحفظ.');
  });

  it('never calls a document’s version «إصدار», which is a release', () => {
    expect(strings(archiveAr).filter(([, v]) => v.includes('إصدار'))).toEqual([]);
  });
});
