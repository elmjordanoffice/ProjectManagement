/**
 * What the contract of a project that is being started says, found by code in its own words (docs/delivery-and-agile.md section
 * 4.2): the dates it writes, each in its sentence with its clause; the project's name, its client and its two days where it says
 * them plainly; and the clauses that speak of how the work is to run, which are shown where that is chosen and suggest nothing.
 */
import { approachPassages, detailsInWords, type DetailInWords, type DetailsInWords } from '@almodeer/domain';
import { writtenDates, type Passage } from '@almodeer/documents';
import { datesIn, type WrittenDay, type WrittenPlace } from '../reading/written';

export type FileKind = 'contract' | 'annex';
/** Words of the contract, with the clause and the document they stand in. `text` is the whole clause, so that the quote can be read in it. */
export type ContractWords = Omit<DetailInWords, 'value'>;

/** A file as it was read. */
export interface ReadFile {
  id: string;
  name: string;
  title: string;
  kind: FileKind;
  language: 'en' | 'ar';
  pages: number;
  passages: readonly Passage[];
}

export interface ContractSays {
  files: { id: string; name: string; kind: FileKind; pages: number; clauses: number }[];
  days: WrittenDay[];
  hijri: WrittenPlace[];
  /** The whole clause of every date, by its passage. */
  clauses: Record<string, string>;
  details: DetailsInWords;
  ways: ContractWords[];
}

/** The clauses shown beside the way of working: those that say the most of it. */
const MAX_WAYS = 2;

/** Until the project has the file, a passage is known by its place in it. */
const passageId = (file: ReadFile, { ordinal }: Passage) => `${file.id}:${ordinal}`;

function waysIn(files: readonly ReadFile[]): ContractWords[] {
  return files
    .flatMap((file) => approachPassages(file.passages.map((p) => ({ id: passageId(file, p), clause: p.clauseRef, text: p.text }))).map((found) => ({ ...found, document: file.title })))
    .sort((a, b) => b.words.length - a.words.length)
    .slice(0, MAX_WAYS)
    .map(({ passage, quote, document }) => ({ clause: passage.clause, quote, text: passage.text, document }));
}

/** `files` in the order they were added, the contract first. `ours` is the organisation that starts the project, which is never its own client. */
export function contractSays(files: readonly ReadFile[], ours: string): ContractSays {
  const passages = files.flatMap((file) => file.passages.map((p) => ({ id: passageId(file, p), document_id: file.id, title: file.title, language: file.language, clause_ref: p.clauseRef, text: p.text })));
  const { days, hijri } = datesIn(passages);
  const dated = new Set([...days.flatMap((d) => d.places), ...hijri].map((place) => place.passageId));
  const details = detailsInWords(
    files.map((file) => ({
      title: file.title,
      kind: file.kind,
      passages: file.passages.map((p) => ({
        clause: p.clauseRef,
        heading: p.heading,
        text: p.text,
        days: writtenDates(p.text).flatMap((d) => (d.on ? [{ on: d.on, sentence: [d.start, d.end] as const, at: d.at }] : [])),
      })),
    })),
    ours,
  );
  return {
    files: files.map(({ id, name, kind, pages, passages: all }) => ({ id, name, kind, pages, clauses: all.length })),
    days,
    hijri,
    clauses: Object.fromEntries(passages.flatMap((p) => (dated.has(p.id) ? [[p.id, p.text]] : []))),
    details,
    ways: waysIn(files),
  };
}
