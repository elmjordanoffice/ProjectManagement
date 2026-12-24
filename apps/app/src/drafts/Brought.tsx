import { View } from 'react-native';
import { draftWords } from '@almodeer/i18n';
import { Act } from '../kit/parts/Buttons';
import { useTell } from '../kit/parts/tell';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import type { Back } from './useDraft';

/**
 * Over what was written earlier and is back in its field: that it is, and the way to clear it. The keyboard stays on that
 * press, which brings it back again. `changed` is said where the record says something else by now.
 */
export function Brought({ of: { back }, sends = false, changed = false }: { of: { back: Back | null }; /** It is sent to somebody, not only saved. */ sends?: boolean; changed?: boolean }) {
  const { locale } = useLook();
  const tell = useTell();
  const w = draftWords(locale);
  if (!back) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
      <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
        {back.cleared ? w.cleared : changed ? w.since : sends ? w.unsent : w.unsaved}
      </Words>
      <Act
        small
        onPress={() => {
          if (back.cleared) return back.undo();
          back.clear();
          tell(w.cleared);
        }}
      >
        {back.cleared ? w.undo : w.clear}
      </Act>
    </View>
  );
}
