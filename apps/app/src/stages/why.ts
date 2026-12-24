import { interpolate, type Messages } from '@almodeer/i18n';
import { errorCode } from '../lib/trpc';
import { whyNot } from '../money/why';

/** Why a check couldn't be marked, the project couldn't be moved or a pack couldn't be made for `party`; nothing where the server gave no reason of its own. */
export function whyNotDone(m: Messages, error: unknown, party = ''): string | undefined {
  const code = errorCode(error);
  const { packLive, notOwed } = m.closure.errors;
  if (code === 'changedElsewhere') return m.stagesView.meanwhile;
  if (code === 'packLive' || code === 'notOwed') return interpolate({ packLive, notOwed }[code], { party });
  return whyNot(m, error);
}
