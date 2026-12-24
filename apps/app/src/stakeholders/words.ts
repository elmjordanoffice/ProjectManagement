import { messageRhythm } from '@almodeer/domain';
import { pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { own } from '../knowledge/words';
import type { Item, StakeholderRow } from '../registers/data';

const ARABIC = /[\u0600-\u06ff]/;
const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** How often a message goes out: as it was written, where that is in the reader's language, else in the app's words where code can read it. */
export function oftenOf(locale: Locale, m: Messages, frequency: string | null): string | null {
  const written = frequency?.trim();
  if (!written) return null;
  if (ARABIC.test(written) === (locale === 'ar')) return opening(written);
  const rhythm = messageRhythm(written);
  return rhythm === null || rhythm === 'as_written' ? own(locale, written) : opening(pluralise(locale, m.registerPages.communication.every[rhythm.every], rhythm.n));
}

/** A person or a group, as the register names them. */
export const nameOf = (row: Pick<StakeholderRow, 'person' | 'groupName'>): string => row.person?.name ?? row.groupName ?? '';

export const audienceName = (item: Pick<Item, 'audiencePartyName' | 'audienceGroup'>): string | null => item.audiencePartyName ?? item.audienceGroup;
