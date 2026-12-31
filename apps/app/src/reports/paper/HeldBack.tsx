import type { ReactNode } from 'react';
import { View } from 'react-native';
import { reportPaperWords } from '@almodeer/i18n';
import { Quiet, useLook } from '../../kit/look';
import { Words } from '../../kit/Words';

/** What a part holds back until a manager says that it goes: the whole of it, or the lines of these records. */
export interface Held {
  whole: boolean;
  entries: readonly { id: string }[];
}

/** What its reader doesn't get until a manager says so: in grey, within the dashes of what isn't there. `row`: one row of a table. */
export function HeldBack({ row = false, children }: { row?: boolean; children: ReactNode }) {
  const { c, locale } = useLook();
  return (
    <View style={{ ...(row ? { flex: 1, minWidth: 0 } : null), marginHorizontal: -14, paddingHorizontal: 13, paddingVertical: 11, borderWidth: 1, borderStyle: 'dashed', borderColor: c.planned, borderRadius: 8 }}>
      <Quiet on>{row ? <View style={{ flexDirection: 'row' }}>{children}</View> : children}</Quiet>
      <View role={row ? 'cell' : undefined}>
        <Words as="note" weight="600" tone="mute" style={{ marginTop: 6 }}>
          {reportPaperWords(locale).sheet.held}
        </Words>
      </View>
    </View>
  );
}
