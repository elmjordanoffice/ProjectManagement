/**
 * The way somebody signs in, and the one used last on this device, which sign-in puts first. It says nothing of who: it
 * stays when they sign out.
 */
import { local } from './local';

/** `oidc` is a sign-in service of the organisation's own. */
export type WayIn = 'google' | 'microsoft' | 'oidc';

const JUST = 'justSignedIn';
const LAST = 'lastWayIn';
const WAYS: readonly string[] = ['google', 'microsoft', 'oidc'] satisfies WayIn[];

/** Marks that somebody is signing in. */
export function signingIn(by: WayIn | 'dev'): void {
  local.set(JUST, by);
}

/** Their account has opened. The way that worked is then the one used last here. */
export function arrived(): void {
  const by = local.get(JUST);
  if (by === null) return;
  local.set(JUST, null);
  if (WAYS.includes(by)) local.set(LAST, by);
}

export function lastWayIn(): WayIn | null {
  const last = local.get(LAST);
  return WAYS.includes(last ?? '') ? (last as WayIn) : null;
}
