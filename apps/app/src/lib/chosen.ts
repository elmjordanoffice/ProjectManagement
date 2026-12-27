/**
 * A language or a look that somebody chose in this tab and that no account has yet: at sign-in, before anybody was known, or
 * without a connection. It goes to the account as soon as there is one to save it (`state/theirLook.ts`), also after the tab was
 * loaded again, and is forgotten when they sign out.
 */
import type { Locale } from '@almodeer/i18n';
import type { AppearancePref } from '../theme/ThemeProvider';
import { tab } from './tab';

export interface Look {
  locale: Locale;
  appearance: AppearancePref;
}

const KEY = 'chosen';
const keep = (look: Partial<Look>): void => tab.set(KEY, JSON.stringify(look));

export const chosen = {
  get: (): Partial<Look> => JSON.parse(tab.get(KEY) ?? '{}') as Partial<Look>,
  add: (look: Partial<Look>): void => keep({ ...chosen.get(), ...look }),
  /** The account has these. What was chosen after they were sent stays. */
  saved({ locale, appearance }: Partial<Look>): void {
    const now = chosen.get();
    keep({ ...(now.locale !== locale && { locale: now.locale }), ...(now.appearance !== appearance && { appearance: now.appearance }) });
  },
};

/** What goes to the account, and what this page takes from it. */
export function settled(account: Omit<Look, 'locale'> & { locale: Locale | null }, here: Look, chose: Partial<Look>): { send: Partial<Look>; take: Partial<Look> } {
  const send: Partial<Look> = account.locale === null ? { locale: here.locale, ...chose } : chose;
  const take: Partial<Look> = {};
  if (account.locale && !send.locale && account.locale !== here.locale) take.locale = account.locale;
  if (!send.appearance && account.appearance !== here.appearance) take.appearance = account.appearance;
  return { send, take };
}
