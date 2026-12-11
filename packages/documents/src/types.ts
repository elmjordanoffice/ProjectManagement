/** Files larger than this are refused before they are read. */
export const MAX_BYTES = 50 * 1024 * 1024;
/** Documents longer than this are refused. */
export const MAX_PAGES = 600;

/** Why a document was refused. The app explains each in the reader's language. */
export type RefusalReason = 'scanned' | 'password' | 'too_large' | 'too_many_pages' | 'unsupported' | 'unreadable' | 'empty';

export interface Refusal {
  refused: RefusalReason;
  /** For a scan: the pages that are images without text. */
  pages?: number[];
}

/** A paragraph as a reader sees it, in logical order, with the pages it sits on. */
export interface Paragraph {
  text: string;
  pageStart: number;
  pageEnd: number;
  /** A number the word processor drew automatically ("4.2", "(a)"), already part of `text`. */
  numbering?: string;
  /** A heading level from the word processor's styles (1 for the top level), when known. */
  headingLevel?: number;
  /** A table row, its cells joined with " | ". Rows are never headings. */
  row?: boolean;
  /** Read in two columns, the column it starts in: 0 for the left half of the page, 1 for the right. */
  column?: 0 | 1;
}

export interface Passage {
  ordinal: number;
  pageStart: number;
  pageEnd: number;
  /** The clause number as written: "4.2", "Annex B, 3", "١-٢", "المادة الخامسة". */
  clauseRef: string | null;
  heading: string | null;
  text: string;
  /** Offsets of `text` in the document text. */
  start: number;
  end: number;
}

export interface ParsedDocument {
  language: 'en' | 'ar';
  pageCount: number;
  /** The whole document as read, paragraphs separated by blank lines. */
  text: string;
  /** The offset in `text` where each page starts. */
  pageStarts: number[];
  passages: Passage[];
}
