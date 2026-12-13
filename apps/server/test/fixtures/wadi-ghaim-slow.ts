/**
 * THE SLOW FIXTURE, WRITTEN BY US, for the server's status tests only (docs/delivery-and-agile.md
 * section 22.2): Wadi Ghaim refill app made the same way as the demo, under its own name and code, but
 * its first three sprints finished 6, 9 and 9 points and Sprint 4 has 4 done. Done per sprint is 8 on
 * average; 128 points are left across both releases on 10 March 2027 (132 on 25 February), which take
 * 16 sprints after Sprint 4, to Thursday 21 October 2027, so Rollout complete is likely on Thursday 2
 * December 2027, after its contract date. The reason is first recorded on Thursday 25 February 2027,
 * when Sprint 3 closes and three sprints first give an average, and counts from 11 March 2027.
 */
import type { Db } from '@almodeer/db';
import { playWadiGhaim, type OwnerQuery, type WadiGhaimIds } from './wadi-ghaim';

export function playSlowWadiGhaim(env: { db: Db; owner: OwnerQuery }): Promise<WadiGhaimIds> {
  return playWadiGhaim(env, 'slow');
}
