import { describe, expect, it } from 'vitest';
import { archiveCheckLine, archivePhrase, archivedBanner, archivedOnLine, keepingLine, tombstoneLine } from './archiveWords';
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

  it('says a gap, an archived project and a deleted one, as section 3.2 writes them', () => {
    expect(archiveCheckLine('en', { check: 'signed_copy_missing', state: 'gap', items: [{ label: 'CR-2' }] })).toBe('CR-2 is signed, but its signed copy is not in the archive.');
    expect(archivedBanner('en', { on: '2027-03-10', by: 'Hana Aziz' })).toEqual({ readOnly: 'Read-only.', rest: 'Archived on 10 March 2027 · Hana Aziz.' });
    // Someone who isn't told by whom reads the day alone.
    expect(archivedBanner('en', { on: '2027-03-10', by: null }).rest).toBe('Archived on 10 March 2027.');
    expect(archivedBanner('ar', { on: '2027-03-10', by: null }).rest).toBe('أُرشف في 10 مارس 2027.');
    // Over its benefits, whose values are recorded after it was archived.
    expect(archivedBanner('en', { on: '2027-03-10', by: 'Hana Aziz' }, true)).toEqual({ readOnly: 'Archived.', rest: 'Values can still be recorded.' });
    expect(archivedBanner('ar', { on: '2027-03-10', by: 'Hana Aziz' }, true)).toEqual({ readOnly: 'مؤرشف.', rest: 'لا يزال تسجيل القيم متاحًا.' });
    expect(archivedOnLine('en', { on: '2027-03-03', by: 'Hana Aziz' })).toBe('Archived on 3 March 2027 by Hana Aziz');
    expect(['en', 'ar'].map((l) => archivedOnLine(l as 'en' | 'ar', { on: '2027-03-03', by: null }))).toEqual(['Archived on 3 March 2027', 'أُرشف في 3 مارس 2027']);
    // Whoever asked for a project to be deleted may have left the organisation, which then no longer knows them.
    const gone = { name: 'Portal', code: 'PRT', deletedOn: '2027-03-03', files: 12, records: 40 };
    expect(tombstoneLine('en', { ...gone, by: 'Hana Aziz' })).toBe('Portal (PRT): deleted on 3 March 2027, asked for by Hana Aziz; 12 files and 40 records went.');
    expect(tombstoneLine('en', { ...gone, by: null })).toBe('Portal (PRT): deleted on 3 March 2027; 12 files and 40 records went.');
    expect(tombstoneLine('ar', { ...gone, by: null }).replace(/[\u2066-\u2069]/g, '')).toBe('«Portal» (PRT): حُذف في 3 مارس 2027؛ وذهب معه 12 ملفًا و40 سجلًا.');
    expect(keepingLine('en', null)).toBe('Archived projects are kept until an owner deletes them.');
    expect(keepingLine('en', 5)).toBe('Archived projects are kept for 5 years. After that, an owner decides whether to delete each one.');
  });

  it('says that there is none, and never "every", where a check has nothing to look at', () => {
    const none = (check: 'plan_not_approved' | 'final_payment_unclaimed' | 'signed_copy_missing' | 'lessons_unconfirmed' | 'acceptance_missing' | 'outgoing_unsent') => ({ check, state: 'nothing' as const, items: [] });
    expect(archiveCheckLine('en', none('plan_not_approved'))).toBe('No plan was drafted.');
    expect(archiveCheckLine('ar', none('plan_not_approved'))).toBe('لم تُصَغ أي خطة.');
    for (const check of ['plan_not_approved', 'acceptance_missing', 'final_payment_unclaimed', 'signed_copy_missing', 'outgoing_unsent', 'lessons_unconfirmed'] as const) {
      expect(archiveCheckLine('en', none(check))).toMatch(/^No /);
      expect(archiveCheckLine('ar', none(check))).toMatch(/^(لا |لم )/);
    }
    expect(archiveCheckLine('en', { check: 'plan_not_approved', state: 'in_place', items: [] })).toBe('Every plan drafted was approved.');
  });

  it('says in Arabic how long archived projects are kept', () => {
    expect(keepingLine('ar', null)).toBe('تُحفظ المشاريع المؤرشفة إلى أن يحذفها أحد المالكين.');
    expect(keepingLine('ar', 5)).toBe('تُحفظ المشاريع المؤرشفة 5 سنوات. وبعدها يقرر أحد المالكين حذف كل مشروع منها أو إبقاءه.');
  });

  it('never calls a document’s version «إصدار», which is a release', () => {
    expect(strings(archiveAr).filter(([, v]) => v.includes('إصدار'))).toEqual([]);
  });
});
