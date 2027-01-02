/**
 * What the app keeps for one person on this device, so it is there when they come back: the project they chose last, the last
 * filter on each list, the views they saved, what they opened lately from search, what they wrote and haven't sent (`drafts/`).
 * Each is kept under the person, and under the project where it belongs to one, so nothing crosses from one
 * account or project to another, and all of it is forgotten when they sign out. Nothing here is sent
 * anywhere.
 */
import { local, type KeptKey } from './local';

const of = (userId: string): KeptKey => `kept.${userId}.`;

/** The key for one thing kept for this person, in this project, or under whatever else it belongs to: an organisation, a document. */
export function keptKey(userId: string, under: string, name: string): KeptKey {
  return `${of(userId)}${under}.${name}`;
}

/** Whether this is a name of what is kept for this person. */
export const isKeptFor = (userId: string, name: string): name is KeptKey => name.startsWith(of(userId));

/** In the name of what a person did and the server hasn't heard of yet (`task/waiting.ts`), and of what they wrote and haven't sent (`drafts/`). */
export const WAITS = 'waiting';
export const DRAFT = 'draft';
const waits = (key: string): boolean => [WAITS, DRAFT].some((kind) => key.includes(`.${kind}.`));

/** Whether something that was written and not sent waits on this device for whoever wrote it. */
export const draftsWait = (): boolean => local.names('kept.').some((key) => key.includes(`.${DRAFT}.`));

/** The names of everything of this kind kept for this person. */
export const keptOf = (userId: string, kind: string): KeptKey[] => local.names(of(userId)).filter((key) => key.includes(`.${kind}.`));

export const kept = {
  get: (key: KeptKey): string | null => local.get(key),
  set: (key: KeptKey, value: string | null): void => local.set(key, value),
};

/** Forgets everything kept for anyone on this device, as they sign out. */
export const forgetKept = (): void => local.forgetAll();

/** Once somebody is signed in: everything kept for anyone but them. */
export const forgetOthers = (userId: string): void => local.forgetAll((key) => isKeptFor(userId, key));

/** A session ran out: everything but what the server hasn't heard of yet, which waits for the same person to sign in again. Anybody else who does has it forgotten. */
export const forgetAllButWaiting = (): void => local.forgetAll(waits);
