/**
 * Runs the evaluation set: parses each contract's files exactly as an upload is parsed, reads them
 * with the configured provider, and scores the reading.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseDocument, type ParsedDocument } from '@almodeer/documents';
import { readDocuments, type AiProvider, type Effort, type Reading, type SourceDocument } from '@almodeer/ai';
import { fixtureName } from './render';
import { scoreContract, type ContractScore, type ScoredPassage } from './score';
import type { EvalContract } from './types';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURES = path.join(ROOT, 'fixtures');
export const RECORDINGS = path.join(ROOT, 'recordings');

/** Every contract in src/contracts, in id order. */
export async function loadContracts(): Promise<EvalContract[]> {
  const dir = path.join(ROOT, 'src', 'contracts');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).sort();
  const loaded = await Promise.all(files.map(async (f) => (await import(pathToFileURL(path.join(dir, f)).href)).contract as EvalContract));
  return loaded.sort((a, b) => a.id.localeCompare(b.id));
}

export interface ParsedContract {
  contract: EvalContract;
  documents: SourceDocument[];
  passages: ScoredPassage[];
}

/** Parses a contract's rendered files. Passage ids name the contract, the document and the passage. */
export async function parseContract(contract: EvalContract): Promise<ParsedContract> {
  const documents: SourceDocument[] = [];
  const passages: ScoredPassage[] = [];
  for (const [i, doc] of contract.documents.entries()) {
    const result = await parseDocument(new Uint8Array(await readFile(path.join(FIXTURES, fixtureName(contract, i)))));
    if (!result.ok) throw new Error(`${contract.id} document ${i + 1} was refused: ${result.refused}`);
    const parsed: ParsedDocument = result;
    const ps = parsed.passages.map((p) => ({ id: `${contract.id}:${i + 1}:${p.ordinal}`, clauseRef: p.clauseRef, heading: p.heading, pageStart: p.pageStart, text: p.text }));
    documents.push({ id: `${contract.id}:${i + 1}`, title: doc.title, kind: doc.kind, language: parsed.language, passages: ps });
    passages.push(...ps);
  }
  return { contract, documents, passages };
}

export interface ContractResult {
  id: string;
  score: ContractScore;
  reading: Reading;
}

export async function evaluateContract(provider: AiProvider, parsed: ParsedContract, effort: Effort): Promise<ContractResult> {
  // The PM reads in the contract's language, so findings and questions are written in it too.
  const reading = await readDocuments(provider, parsed.documents, parsed.contract.language, { effort });
  return { id: parsed.contract.id, score: scoreContract(parsed.contract.expected, reading, parsed.passages), reading };
}
