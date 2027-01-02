/** The team's estimate: one press for the usual numbers, a field for any other, and none. */
import { useState } from 'react';
import { View } from 'react-native';
import { ESTIMATE_BUTTONS } from '@almodeer/domain';
import type { SprintPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { edge, OWN_INKS } from '../kit/edge';
import { useLook } from '../kit/look';
import { Act, Field, Go } from '../kit/parts';
import { pressedIn } from '../kit/parts/Buttons';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { estimateChipName, parseEstimate } from './words';

export function EstimatePick({ w, value, onPick, busy = false }: { w: SprintPageWords; value: number | null; onPick: (value: number | null) => void; busy?: boolean }) {
  const { c, locale, lift, focusRing } = useLook();
  const usual = value === null || (ESTIMATE_BUTTONS as readonly number[]).includes(value);
  const [other, setOther] = useState<string | null>(usual ? null : String(value));
  const read = other === null ? null : parseEstimate(other);
  const chip = (key: string, on: boolean, words: string, said: string, onPress: () => void) => (
    <Target
      key={key}
      to={{ onPress }}
      {...pressedIn(on)}
      aria-label={said}
      style={({ hovered, focused }) => [
        { minWidth: 46, minHeight: 44, borderRadius: corners.choice, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : hovered ? c.hover : c.raised },
        on ? [OWN_INKS, focused ? edge(c.paper, focusRing + 1.5) : null] : { boxShadow: lift },
      ]}
    >
      <Words weight="600" tight figures tone={on ? 'paper' : 'ink'}>
        {words}
      </Words>
    </Target>
  );
  return (
    <View style={{ gap: 10 }}>
      <View role="group" aria-label={w.item.estimate} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ESTIMATE_BUTTONS.map((n) => chip(String(n), value === n, w.n(n), estimateChipName(locale, n), () => (setOther(null), onPick(n))))}
        {chip('none', value === null, w.board.noEstimate, w.board.noEstimate, () => (setOther(null), onPick(null)))}
      </View>
      {other === null ? (
        <View style={{ flexDirection: 'row' }}>
          <Act small landing="other-estimate" onPress={() => setOther('')}>
            {w.item.estimateOther}
          </Act>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, maxWidth: 340 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Field label={w.item.estimateOther} kind="number" value={other} onChange={(v) => setOther(v.slice(0, 5))} help={w.item.estimateError} error={other.trim() && read === null ? w.item.estimateError : null} onSubmit={() => read !== null && read !== value && onPick(read)} focused={usual} />
          </View>
          {read !== null && read !== value ? (
            <View style={{ marginTop: 26 }}>
              <Go waiting={busy} onPress={() => onPick(read)}>
                {w.item.save}
              </Go>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}
