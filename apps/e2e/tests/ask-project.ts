/**
 * Ask's journeys and shots read the demo with Qamar lab results app as its fixtures play it
 * (docs/knowledge-and-archive.md sections 21.1 and 21.2): its history, then its knowledge, which shares
 * L1 to L3 with the organisation, keeps L4 to the project and fills the Library. Each is played once,
 * through the server's routes. Demo data, fictional and written by us.
 */
import type { APIRequestContext } from '@playwright/test';
import { ensureKnowledge } from './knowledge-fixture';

/** Qamar lab results app's id, with its knowledge, played the first time it is needed; the request is left signed in as Hana Aziz. */
export function ensureAskProject(request: APIRequestContext): Promise<string> {
  return ensureKnowledge(request);
}
