import { deliveredOf, goLiveLands, withOff } from '@almodeer/domain';
import { headlines, landsWords, projectStatusWord, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { ProjectEnd } from '../drawings/chain/contract';
import type { Press } from '../kit/hand';
import { stateStone } from '../shell/frameFacts';

/** What the project's own list says of it. */
export interface HeldProject {
  id: string;
  name: string;
  startsOn: string | null;
}

/**
 * One of the reader's projects as a row of `Finishes`. A finish that isn't there was withheld or isn't known, so the row
 * then holds the contract's date alone and says nothing of a forecast. Whoever is `told` how it stands is also told that it has no status yet.
 */
export function projectEnd(locale: Locale, today: string, { id, name, startsOn }: HeldProject, read: AppRouterOutputs['status']['finishes'][number] | undefined, more: { open: Press; note?: string | null; told: boolean }): ProjectEnd {
  const met = read?.live?.done ?? false;
  const finish = read?.finish;
  // Whoever isn't given how the project stands isn't told either that it went live, or was delivered, after the contract's date.
  const contract = met && !read?.status ? null : (read?.contract ?? null);
  // A reader without the forecast is told of a delivery of the project alone (E168).
  const delivered = met ? null : (finish?.delivered ?? (read?.live?.deliveredOn ? deliveredOf({ status: 'not_started', deliveredOn: read.live.deliveredOn, deliveredTo: read.live.deliveredTo, dates: [] }) : null));
  const none = !!read && !read.status && !met && !delivered && more.told;
  return {
    id,
    name,
    status: read?.status ? { stone: stateStone(read.status), words: met ? landsWords(locale, today).wentLive : projectStatusWord(locale, read.status) } : none ? { stone: null, words: headlines.project.none({ locale, today }).lines[0]! } : null,
    note: more.note ?? null,
    start: startsOn,
    due: contract ? { on: contract, ...withOff(finish?.contract ?? {}) } : null,
    delivered,
    lands: finish && !finish.finished && !delivered ? goLiveLands(finish) : null,
    met,
    metOn: read?.live?.on ?? null,
    open: more.open,
  };
}
