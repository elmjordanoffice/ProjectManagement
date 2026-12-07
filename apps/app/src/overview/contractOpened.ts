/**
 * Whether the person has opened the contract on this device, so the Overview offers "Read the
 * contract" only until they have (UX-10). Kept per person and per document in local storage: it
 * is a reminder, not a record, and nothing is sent anywhere.
 */
import { local } from '../lib/local';

const key = (userId: string, documentId: string) => `contractOpened.${userId}.${documentId}`;

export function markContractOpened(userId: string, documentId: string): void {
  local.set(key(userId, documentId), '1');
}

export function contractOpened(userId: string, documentId: string): boolean {
  return local.get(key(userId, documentId)) === '1';
}
