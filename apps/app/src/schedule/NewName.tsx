import { View } from 'react-native';
import type { ScheduleWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { useNextDraft, useNextName } from '../plan/useNextName';
import { Icon } from '../ui/Icon';
import { XIcon } from '../ui/icons';
import { CellInput, INSIDE } from './CellInput';
import { useFinger } from './mark';

const LIST = 'schedule';

/** The name of a new piece, written in the row where it will stand. */
export function NewName({ milestone, w, onPut, onClose }: { milestone: boolean; w: ScheduleWords; onPut: (name: string) => void; onClose: () => void }) {
  const { c } = useLook();
  const size = useFinger() ? 44 : 24;
  const { next, put, keys } = useNextName(LIST, onPut, onClose);
  return (
    <View {...keys} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 2, marginStart: -INSIDE }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <CellInput
          value={next.written}
          onChangeText={next.write}
          aria-label={milestone ? w.adding.milestone : w.adding.task}
          placeholder={w.adding.how}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={put}
        />
      </View>
      <Target to={{ onPress: onClose }} aria-label={w.adding.stop} style={({ hovered }) => ({ width: size, height: size, marginEnd: size === 44 ? -8 : 0, alignItems: 'center', justifyContent: 'center', borderRadius: size / 2, backgroundColor: hovered ? c.hover : undefined })}>
        <Icon icon={XIcon} size={14} color={c.mute} />
      </Target>
    </View>
  );
}

/** A name that was begun earlier is back in its row: that it is, and the way to clear it, over the rows. */
export function NameBack() {
  const next = useNextDraft(LIST);
  // It is typed in the row, so what is written there since it was cleared isn't written over from here.
  return next.back?.cleared && next.written ? null : <Brought of={next} />;
}
