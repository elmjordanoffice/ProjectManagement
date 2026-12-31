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

/** The same `below` the page's line on a phone. A finger's height is room of its own, so the head leaves less of it under that, and in the lowest windows none, so that the first action is whole over the tab bar. */
export function AsSponsorBelow() {
  const { window } = useLook();
  const { under } = useHeadRoom();
  const air = window.height <= 600 ? 0 : 6;
  return (
    <View style={{ marginTop: air, marginBottom: air - under }}>
      <AsSponsor />
    </View>
  );
}
