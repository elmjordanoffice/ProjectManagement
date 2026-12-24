/**
 * Whether the person has opened the contract on this device, so the Overview offers "Read the
 * contract" only until they have (UX-10). Kept per person and per document on this device: it
 * is a reminder, not a record, and nothing is sent anywhere.
 */
import { kept, keptKey } from '../lib/kept';

const key = (userId: string, documentId: string) => keptKey(userId, documentId, 'contractOpened');

export function markContractOpened(userId: string, documentId: string): void {
  kept.set(key(userId, documentId), '1');
}

export function contractOpened(userId: string, documentId: string): boolean {
  return kept.get(key(userId, documentId)) === '1';
}
