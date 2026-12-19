/** Where Knowledge lives: outside any project, at its own address (docs/knowledge-and-archive.md section 3.1; decision E78). */
export const KNOWLEDGE_HOME = '/knowledge';

/** Whether an address is Knowledge or one of its pages. */
export function inKnowledge(pathname: string): boolean {
  return pathname === KNOWLEDGE_HOME || pathname.startsWith(`${KNOWLEDGE_HOME}/`);
}
