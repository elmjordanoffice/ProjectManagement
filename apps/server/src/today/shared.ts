/**
 * Loads shared within one digest (docs/one-today.md section 8.2; docs/architecture.md section 3.18):
 * the bench found a project manager's digest spending most of its time reading the same project
 * several times over, once for each route that reads it, the Project plan above all. While one digest
 * is composed, the loads that several of its routes make of the same project, as the same person in the
 * same organisation, are made once and handed to each route that asks: the organisation's check of the
 * person, the plan's rows (`readPlan`), the contract calendar's (`loadDue`) and the status's run
 * (`refreshStatus`).
 *
 * A scope belongs to one person in one organisation, the digest's reader. A load is shared only when it
 * is read as that person, and, where it names one, in that organisation; any other load in the scope is
 * made afresh, so nothing read as one person or in one organisation reaches another. Each route still
 * runs its own checks in its own transaction before it reads, and the routes only read what they are
 * handed: a test holds the shared values frozen while every seeded person's digests are composed
 * (apps/server/test/today-all-shared.test.ts). Nothing outlives the scope: the next digest, and every
 * request outside one, reads afresh.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

/** The person and organisation a load is read as. */
export interface ReadAs {
  userId: string;
  /** Given where the caller names the organisation it reads in. */
  orgId?: string;
}

interface Scope {
  userId: string;
  orgId: string;
  loads: Map<string, Promise<unknown>>;
}

const scope = new AsyncLocalStorage<Scope>();

/**
 * Runs `fn` in a scope of the person's in the organisation, in which each shared load is made once: the
 * scope it is already in when that is the same person's in the same organisation, or one of its own.
 */
export function withSharedLoads<T>(who: { userId: string; orgId: string }, fn: () => Promise<T>): Promise<T> {
  const current = scope.getStore();
  if (current && current.userId === who.userId && current.orgId === who.orgId) return fn();
  return scope.run({ userId: who.userId, orgId: who.orgId, loads: new Map() }, fn);
}

/**
 * The load named by `key`, read as `as`: made once in a scope of that person's (in that organisation,
 * where it names one) and handed to each later caller in it; made each time outside one, or when read
 * as anyone else. A load that fails is forgotten, so the next caller tries again.
 */
export function sharedLoad<T>(as: ReadAs, key: string, load: () => Promise<T>): Promise<T> {
  const current = scope.getStore();
  if (!current || current.userId !== as.userId || (as.orgId !== undefined && as.orgId !== current.orgId)) return load();
  const found = current.loads.get(key) as Promise<T> | undefined;
  if (found) return found;
  const made = load();
  current.loads.set(key, made);
  made.catch(() => current.loads.delete(key));
  return made;
}
