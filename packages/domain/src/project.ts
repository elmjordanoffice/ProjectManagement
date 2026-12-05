import { z } from 'zod';

export const PARTY_KINDS = ['client', 'vendor', 'sponsor', 'internal', 'partner'] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];

export const DOCUMENT_KINDS = ['contract', 'rfp', 'proposal', 'annex', 'minutes', 'message', 'answer', 'other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DEPUTY_AUTHORITY = ['suggest', 'act_after_approval', 'act_on_routine'] as const;
export type DeputyAuthority = (typeof DEPUTY_AUTHORITY)[number];

/** Parties whose people a guest of another party may see: our own side, never another outside party. */
export function partyVisibleToGuest(party: { id: string; kind: PartyKind }, guestPartyId: string): boolean {
  return party.id === guestPartyId || party.kind === 'internal' || party.kind === 'sponsor';
}

/** A project's short code, used in identifiers such as MDR-142. Two to five capital letters. */
export const projectCode = z
  .string()
  .regex(/^[A-Z]{2,5}$/, 'Use two to five capital letters');

export function formatItemId(code: string, number: number): string {
  return `${code}-${number}`;
}
