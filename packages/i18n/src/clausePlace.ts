/**
 * Where a clause stands, as a page says it: a clause of the contract by its number, and one of an annex with the annex
 * before it, "Annex B, B.2", since a reader can't open "B.2" by itself. The annex's name is the start of its file's title.
 */
import { clauseLabel } from './clauseLabel';
import type { Locale } from './format';

const FILE = /^\s*((?:annex|appendix|schedule|exhibit|attachment)\s+(?:[a-z]|\d{1,2})|(?:الملحق|المرفق)\s+\(?(?:[أ-ي]|\d{1,2})\)?)(?=$|[\s:،,.–-])/iu;
const NAMED = /^(?:annex|appendix|schedule|exhibit|attachment|الملحق|المرفق)\s/iu;

/** The short name of a file that is part of a contract: "Annex B" of "Annex B: delivery schedule". Null for the contract itself. */
export const annexOf = (title: string | null | undefined): string | null => FILE.exec(title ?? '')?.[1]?.trim() ?? null;

/** A clause's reference with the annex it stands in, as `clauseLabel` reads it: "Annex B, B.2", and "4.3" of the contract itself. */
export function clauseIn(clause: string, title: string | null | undefined): string {
  const annex = annexOf(title);
  return annex && !NAMED.test(clause.trim()) ? `${annex}${/[\u0621-\u064A]/.test(annex) ? '،' : ','} ${clause.trim()}` : clause;
}

/** `clause` as the document numbers it, or null where the words stand in no numbered clause: then only an annex has a name. */
export function clausePlace(locale: Locale, clause: string | null, title: string | null | undefined): string | null {
  if (clause?.trim()) return clauseLabel(locale, clauseIn(clause, title));
  const annex = annexOf(title);
  return annex ? clauseLabel(locale, annex) : null;
}
