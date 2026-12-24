import type { PartyKind } from '@almodeer/domain';
import type { Side } from '../drawings';

/** Whose side a party's people stand on, as their faces show it: ours, the client's, or another company's. */
export const PARTY_SIDE: Record<PartyKind, Exclude<Side, 'you' | 'none'>> = { internal: 'us', sponsor: 'us', client: 'client', vendor: 'vendor', partner: 'vendor' };
