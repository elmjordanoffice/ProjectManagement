/**
 * What the app keeps for one person on this device, so it is there when they come back: the project they chose last, the last
 * filter on each list, the views they saved, what they opened lately from search, a letter they are writing. Each is kept
 * under the person, and under the project where it belongs to one, so nothing crosses from one
 * account or project to another, and all of it is forgotten when they sign out. Nothing here is sent
 * anywhere.
 */
import { local, type KeptKey } from './local';

const of = (userId: string): KeptKey => `kept.${userId}.`;

/** The key for one thing kept for this person, in this project, or under whatever else it belongs to: an organisation, a document. */
export function keptKey(userId: string, under: string, name: string): KeptKey {
  return `${of(userId)}${under}.${name}`;
}

export const kept = {
  get: (key: KeptKey): string | null => local.get(key),
  set: (key: KeptKey, value: string | null): void => local.set(key, value),
};

/** Forgets everything kept for anyone on this device, at sign-out; or, once somebody is signed in, for anyone but them. */
export function forgetKept(butFor?: string): void {
  local.forgetAll(butFor === undefined ? undefined : of(butFor));
}
