/**
 * What the app keeps for one person on this device, so it is there when they come back: the last
 * filter on each list, the views they saved, the command palette's recent items and which spaces
 * the sidebar lists open. Each is kept under the person, and under the project where it belongs to
 * one, so nothing crosses from one account or project to another, and all of it is forgotten when
 * they sign out. Nothing here is sent anywhere.
 */
import { local } from './local';

const PREFIX = 'kept.';

/** The key for one thing kept for this person in this project. */
export function keptKey(userId: string, projectId: string, name: string): string {
  return `${PREFIX}${userId}.${projectId}.${name}`;
}

/** The key for something kept for this person whichever project is open. */
export function personKey(userId: string, name: string): string {
  return `${PREFIX}${userId}.${name}`;
}

export const kept = {
  get: (key: string): string | null => local.get(key),
  set: (key: string, value: string | null): void => local.set(key, value),
};

/** Forgets everything kept for anyone on this device, at sign-out. */
export function forgetKept(): void {
  local.forget(PREFIX);
}
