/** The account menu (docs/ui/pages/sheets-states.md section 9): an invitation that waits, how the app looks and in which language, settings and signing out. */
import { pluralise } from '@almodeer/i18n';
import { AccountMenu, useLook } from '../kit';
import { useSession } from '../state/session';
import { useUnsent } from '../task/waiting';
import { useTheme } from '../theme/ThemeProvider';
import { useTurns } from '../theme/useTurns';
import { initialsOf } from '../ui';
import { EnvelopeSimpleIcon, GearSixIcon } from '../ui/icons';
import { useInvited } from './useFrameFacts';

export function Account({ onClose }: { onClose: () => void }) {
  const { locale, m } = useLook();
  const { appearancePref } = useTheme();
  const { setAppearancePref, setLocale } = useTurns();
  const { me, signOut } = useSession();
  const invited = useInvited();
  const unsent = useUnsent(me.user.id);
  return (
    <AccountMenu
      me={{ name: me.user.name, initials: initialsOf(me.user.name), side: 'you' }}
      address={me.user.email}
      invitation={invited ? { href: `/invite/${me.pending[0]!.id}`, words: invited, icon: EnvelopeSimpleIcon } : null}
      appearance={appearancePref === 'system' ? 'device' : appearancePref}
      onAppearance={(to) => setAppearancePref(to === 'device' ? 'system' : to)}
      language={locale}
      onLanguage={setLocale}
      settings={{ href: '/settings', words: m.settings.title, icon: GearSixIcon }}
      onSignOut={() => void signOut()}
      loses={unsent ? pluralise(locale, m.waiting.signOut, unsent) : undefined}
      onClose={onClose}
    />
  );
}
