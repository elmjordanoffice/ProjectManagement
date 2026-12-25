/** Where Knowledge lives: outside any project, at its own address (docs/knowledge-and-archive.md section 3.1; decision E78). */
export const KNOWLEDGE_HOME = '/knowledge';

/** An item of the Library, open beside the page. */
export const itemHref = (id: string): string => `${KNOWLEDGE_HOME}/library/${id}`;

/** Whether an address is Knowledge or one of its pages. */
export function inKnowledge(pathname: string): boolean {
  return pathname === KNOWLEDGE_HOME || pathname.startsWith(`${KNOWLEDGE_HOME}/`);
}

/** Asks for every lesson of the organisation: Knowledge finds and narrows among them itself. */
export const EVERY_LESSON = { words: null, tag: null, client: null, approach: null };
