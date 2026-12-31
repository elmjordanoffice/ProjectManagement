import { View } from 'react-native';
import { planHomeWords } from '@almodeer/i18n';
import { Act, useLook, Words } from '../../kit';
import { factOf } from '../../planHome/facts';
import { heldOf, useRoom } from '../../rehearsal/data';
import { PAGE_HREF } from '../../shell/navOrder';

/** The way from Risks to the rehearsal room, for the managers alone, with what its ways still ask as Plan's own page counts them. */
export function ToRehearsal({ today }: { today: string }) {
  const { locale, m } = useLook();
  const held = factOf('rehearsal', { today, manages: true, rehearsal: heldOf(useRoom(null).data) });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }}>
      <Act small href={PAGE_HREF.rehearsal}>
        {m.nav.known.rehearsal}
      </Act>
      {held ? (
        <Words as="note" tone={held.needs ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
          {planHomeWords(locale, today).fact(held.fact, true)}
        </Words>
      ) : null}
    </View>
  );
}
