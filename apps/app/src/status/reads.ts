/** Who reads the status on our side: everyone but a client's or vendor's representative. */
export function readsStatus(role: string | null, orgRole: string): boolean {
  return orgRole !== 'guest' && role !== 'client_rep' && role !== 'vendor_rep';
}
