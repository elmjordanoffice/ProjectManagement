import { View } from 'react-native';
import { Act, useHeadRoom, useLook } from '../kit';
import { PAGE_HREF } from '../shell/navOrder';

/** The way from the managers' reports and the project's health to the page as the sponsor reads it. */
export function AsSponsor() {
  const { m } = useLook();
  return (
    <Act small href={PAGE_HREF.sponsorView}>
      {m.nav.known.sponsorView}
    </Act>
  );
}

/** The same `below` the page's line on a phone. A finger's height is room of its own, so the head leaves less of it under that. */
export function AsSponsorBelow() {
  const { under } = useHeadRoom();
  return (
    <View style={{ marginTop: 6, marginBottom: 6 - under }}>
      <AsSponsor />
    </View>
  );
}
