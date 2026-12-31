import { View } from 'react-native';
import { headlines, interpolate, personName } from '@almodeer/i18n';
import { Acts, Go, LargeThing, useLook, Words } from '../kit';
import { ORG_PAGE_HREF } from '../organisation/pages';
import type { Started } from './going';
import type { SoFarFacts } from './SoFar';

/** The project has begun with somebody else as its manager: it is theirs from here on, and whoever started it holds no role on it. */
export function Theirs({ w, today, started: { manager, contract } }: Pick<SoFarFacts, 'w'> & { today: string; started: Started }) {
  const { locale } = useLook();
  return (
    <>
      <LargeThing says={headlines.newProject.ready({ locale, today })} landing="step" />
      <View style={{ marginTop: 18, maxWidth: 520 }}>
        <Words>{interpolate(contract ? w.theirs.contract : w.theirs.bare, { name: personName(locale, manager.name) })}</Words>
      </View>
      <View style={{ marginTop: 22 }}>
        <Acts>
          <Go href={ORG_PAGE_HREF.projects}>{w.theirs.projects}</Go>
        </Acts>
      </View>
    </>
  );
}
