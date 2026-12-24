/**
 * The files a contract names, by code: "Annex A", "Appendix 2", «الملحق (أ)». A project that doesn't hold
 * one of them has a gap, and the page that says so says it in the contract's own words, with its clause.
 */
export interface NamedFile {
  /** As the contract writes it. */
  name: string;
  language: 'en' | 'ar';
  passageId: string;
  documentId: string;
  /** Where it is first named. */
  clause: string | null;
}

/** A name is a word for a paper and its letter or number: a "schedule" with neither is a timetable. */
const NAMED: Record<'en' | 'ar', RegExp> = {
  en: /\b(Annex|Appendix|Schedule|Exhibit|Attachment)\s+([A-Z]|\d{1,2})\b(?![.\d]*\d)/g,
  ar: /(الملحق|المرفق)\s+\(?([A-Zأ-ي]|[\d٠-٩]{1,2}|الأول|الثاني|الثالث|الرابع|الخامس)\)?(?![\u0621-\u064a\d])/g,
};

const plain = (text: string) => text.toLowerCase().replace(/[()"“”«»:.,،]/g, ' ').replace(/\s+/g, ' ').trim();

const held = (name: string, titles: readonly string[]) => titles.some((title) => ` ${plain(title)} `.includes(` ${plain(name)} `));

/** Those named in the papers and held under no title, each once, where it is first named. */
export function missingFiles(
  passages: readonly { id: string; documentId: string; clause: string | null; text: string; language: 'en' | 'ar' }[],
  titles: readonly string[],
): NamedFile[] {
  const out = new Map<string, NamedFile>();
  for (const p of passages) {
    for (const [name] of p.text.matchAll(NAMED[p.language])) {
      const key = plain(name);
      if (!out.has(key) && !held(name, titles)) out.set(key, { name: name.trim(), language: p.language, passageId: p.id, documentId: p.documentId, clause: p.clause });
    }
  }
  return [...out.values()];
}
