/**
 * The questions Deputy's panel offers with one press (docs/ui/pages/sheets-states.md section 8). Deputy answers from the contract,
 * the registers, the decisions and what was sent, so a page about one of those has its own, and any other has the project's.
 */
import type { FrameWords } from '@almodeer/i18n';
import type { Rowless, Section } from './navOrder';

type Questions = FrameWords['deputy']['questions'];

/** What a page is about, and whether its answers stand in the documents. */
const TOPIC: Partial<Record<Section | Rowless, { of: keyof Questions; inDocuments: boolean }>> = {
  contract: { of: 'contract', inDocuments: true },
  documents: { of: 'contract', inDocuments: true },
  scope: { of: 'scope', inDocuments: false },
  risks: { of: 'risks', inDocuments: false },
  rehearsal: { of: 'risks', inDocuments: false },
  decisions: { of: 'decisions', inDocuments: false },
  runDecisions: { of: 'decisions', inDocuments: false },
  budget: { of: 'payment', inDocuments: true },
  stages: { of: 'acceptance', inDocuments: true },
};

/** Two questions that fit the page that is open, of what the person can read. */
export function questionsFor(words: Questions, page: string | undefined, reads: { documents: boolean; decisions: boolean }): { about: 'page' | 'project'; ask: string[] } {
  const topic = TOPIC[page as keyof typeof TOPIC];
  if (topic && (!topic.inDocuments || reads.documents)) return { about: 'page', ask: [...words[topic.of]] };
  return { about: 'project', ask: [...(reads.documents ? words.contract.slice(0, 1) : []), ...(reads.decisions ? words.decisions.slice(0, 1) : [])] };
}
