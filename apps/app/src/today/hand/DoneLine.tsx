import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { Act, Panel, Rows, useLook, Words } from '../../kit';
import { Icon } from '../../ui/Icon';
import { CheckIcon, ClockIcon } from '../../ui/icons';
import { useDayPage } from '../day';
import type { DoneThing } from './done';

/** Its room, whatever stands in it: a line, and on a phone the ways back under it. So the first thing that is done moves nothing. */
const ROOM = { phone: 48, wide: 24 } as const;

/**
 * Under the page's own line: the day, until something was done, and then what was done last, with the way back. What was done
 * before it is one press away. Nothing is counted beyond this visit, and nobody else sees it.
 */
export function DoneLine({ first, done }: { first: string; done: readonly DoneThing[] }) {
  const { layout, locale } = useLook();
  const { hand } = useDayPage();
  const [open, setOpen] = useState(false);
  const phone = layout === 'phone';
  const last = done.at(-1);
  const several = done.length > 1;
  useEffect(() => {
    if (!several) setOpen(false);
  }, [several]);
  return (
    <>
      <View aria-live="polite" {...{ dataSet: { said: last?.key ?? '' } }} style={{ marginTop: 3, flexDirection: phone ? 'column' : 'row', flexWrap: phone ? 'nowrap' : 'wrap', columnGap: 14, minHeight: phone ? ROOM.phone : ROOM.wide }}>
        {last ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
              <Mark later={last.later} />
              <Words weight="500" record style={{ flexShrink: 1 }}>
                {last.words}
              </Words>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, minHeight: 22 }}>
              <Back of={last} />
              {several ? <Small onPress={() => setOpen(true)}>{hand.doneMore(done.length - 1)}</Small> : null}
            </View>
          </>
        ) : (
          <Words tone="mute" balance>
            {first}
          </Words>
        )}
      </View>
      {/* Beside what is read out, not in it: all of the list would be read with every thing that is done. */}
      <Panel open={open} onClose={() => setOpen(false)} title={hand.done.title}>
        <Rows>
          {[...done].reverse().map((one) => (
            <View key={one.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
              <Mark later={one.later} />
              <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
                <Words>{one.words}</Words>
                {one.about ? (
                  <Words as="note" tone="mute" record="whole">
                    {one.about}
                  </Words>
                ) : null}
                {one.undo ? null : <Back of={one} />}
              </View>
              {one.undo ? <Back of={one} said={`${partsWords(locale).undo}: ${one.words}`} /> : null}
            </View>
          ))}
        </Rows>
      </Panel>
    </>
  );
}

/** The way back, or why there is none. */
function Back({ of: { undo, kept }, said }: { of: DoneThing; said?: string }) {
  const { locale } = useLook();
  if (undo)
    return (
      <Small onPress={undo} said={said}>
        {partsWords(locale).undo}
      </Small>
    );
  return kept ? (
    <Words as="note" tone="mute">
      {kept}
    </Words>
  ) : null;
}

/** A quiet button in a line of words: its room for a finger lies over the lines beside it. */
function Small({ children, onPress, said }: { children: string; onPress: () => void; said?: string | undefined }) {
  return (
    <View style={{ marginVertical: -11 }}>
      <Act small onPress={onPress} said={said}>
        {children}
      </Act>
    </View>
  );
}

/** What is settled carries the tick, and what comes back the clock. */
function Mark({ later = false }: { later?: boolean | undefined }) {
  const { c, scale } = useLook();
  return <Icon icon={later ? ClockIcon : CheckIcon} weight="bold" size={16 * scale} color={c.ink} />;
}
