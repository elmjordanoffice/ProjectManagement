
export const PARTY_KINDS = ['client', 'vendor', 'sponsor', 'internal', 'partner'] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];

export const DOCUMENT_KINDS = ['contract', 'rfp', 'proposal', 'annex', 'minutes', 'message', 'answer', 'other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DEPUTY_AUTHORITY = ['suggest', 'act_after_approval', 'act_on_routine'] as const;
export type DeputyAuthority = (typeof DEPUTY_AUTHORITY)[number];
