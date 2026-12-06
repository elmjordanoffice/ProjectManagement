/**
 * The shape of an evaluation contract: fictional documents written for the purpose, and the items
 * a careful reader would take from them, written by hand (docs/architecture.md section 5.3).
 */
import type { ContractItemKind, DocumentKind, FindingKind, ItemFields } from '@almodeer/domain';

/**
 * One block of a document, in reading order.
 * - `title`: the document's title.
 * - `section`: a heading. In Word files `num` makes it an automatically numbered level-1 heading.
 * - `clause`: a numbered clause. In PDFs `ref` is written before the text; in Word files the
 *   number is drawn by Word's automatic numbering and must come out as `ref`.
 * - `p`: an unnumbered paragraph (a preamble, a lettered item, a closing line).
 */
export type Block =
  | { title: string }
  | { section: string; num?: boolean }
  | { clause: string; ref: string }
  | { p: string };

export interface EvalDocument {
  kind: Exclude<DocumentKind, 'answer'>;
  title: string;
  format: 'pdf' | 'docx';
  /** A running header line for PDFs, as an exported Word document would carry. */
  header?: string;
  blocks: Block[];
}

/**
 * Where an item should cite: a clause reference as the parser reports it ("4.2", "B.1", "٣-٢"),
 * or "~" and a phrase for an unnumbered passage containing that phrase.
 */
export type CiteTarget = string;

export type ExpectedItem = {
  [K in ContractItemKind]: {
    kind: K;
    /** Only the fields named here are checked. A null means the contract gives no value and none may be invented. */
    fields: Partial<ItemFields<K>>;
    /** Any of these passages is a correct citation. */
    cites: CiteTarget[];
    /** A reasonable reader might or might not list it: neither counted as missed nor as extra. */
    optional?: boolean;
  };
}[ContractItemKind];

export interface ExpectedFinding {
  kind: FindingKind;
  /** For a contradiction, every passage named must be cited; otherwise any one of them. */
  cites: CiteTarget[];
  /** What the finding is about, for the person reading the results. */
  about: string;
  optional?: boolean;
}

export interface EvalContract {
  id: string;
  /** The sector, for variety across the set. */
  sector: string;
  language: 'en' | 'ar';
  documents: EvalDocument[];
  expected: { items: ExpectedItem[]; findings: ExpectedFinding[] };
}
