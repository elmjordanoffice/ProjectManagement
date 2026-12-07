/**
 * What "About the contract" starts with (docs/living-plans.md 4.5). The client party is pre-set when
 * the project has exactly one, because then there is nothing to choose; with several, or none, the
 * project manager chooses. A party confirmed before is kept.
 */
export function presetClientParty(confirmed: string | null | undefined, clientParties: readonly { id: string }[]): string | null {
  if (confirmed) return confirmed;
  return clientParties.length === 1 ? clientParties[0]!.id : null;
}
