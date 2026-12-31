/** The project's working days and its holidays, over the Schedule: the same as in the project's settings, with what a change moves before it is made. */
import { useState } from 'react';
import { View } from 'react-native';
import { settingsPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { PageArea } from '../kit/Brief';
import { Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { useOne } from '../settings/project/useOne';
import { DaysCounted } from '../settings/project/Week';
import type { PlanSnapshot } from './data';

export function CalendarSheet({ snapshot, onClose }: { snapshot: PlanSnapshot; onClose: () => void }) {
  const { week: w } = settingsPageWords(useLook().locale);
  const [width, setWidth] = useState(0);
  const one = useOne();
  return (
    <Panel open fills onClose={onClose} title={w.title}>
      {/* What is arranged by its width here has the panel's, not the page's under it. */}
      <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ gap: 16 }}>
        <Words as="note" tone="mute">
          {w.note}
        </Words>
        <PageArea page={{ width, wide: false, pad: 0 }}>
          <View>
            <DaysCounted snapshot={snapshot} one={one} />
          </View>
        </PageArea>
      </View>
    </Panel>
  );
}
