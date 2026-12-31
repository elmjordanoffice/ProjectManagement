import { Act, useLook } from '../kit';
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
