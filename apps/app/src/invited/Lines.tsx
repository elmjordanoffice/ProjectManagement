/**
 * The invitations that wait for somebody who has the app open already (docs/ui/pages/sheets-states.md section 10): one line for
 * each, over the page they open it on. Until it was there an invitation was a mark on their own picture, which nobody looks at.
 */
import { View } from 'react-native';
import { invitedPageWords } from '@almodeer/i18n';
import { Act, useLook, Words } from '../kit';
import { usePathname } from '../lib/here';
import { isFirstPage } from '../shell/navOrder';
import { useSession, type Me } from '../state/session';
import { Icon } from '../ui/Icon';
import { EnvelopeSimpleIcon } from '../ui/icons';

const NONE: Me['pending'] = [];

/** Those to say on the page that is open: where the person lands, and nowhere else. */
export function useInvitationsHere(): Me['pending'] {
  const { me } = useSession();
  return isFirstPage(usePathname()) ? me.pending : NONE;
}

export function InvitationLines({ of }: { of: Me['pending'] }) {
  const { c, layout, locale } = useLook();
  const w = invitedPageWords(locale);
  return of.map((invitation) => {
    const line = w.waits(invitation);
    return (
      <View key={invitation.id} role="status" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2, paddingVertical: 8 }}>
        {layout === 'phone' ? null : <Icon icon={EnvelopeSimpleIcon} size={18} weight="fill" color={c.ink} />}
        <Words as="note" weight="600" style={{ flexShrink: 1 }}>
          {line}
        </Words>
        <Act small href={`/invite/${invitation.id}`} said={`${w.answer}: ${line}`}>
          {w.answer}
        </Act>
      </View>
    );
  });
}
