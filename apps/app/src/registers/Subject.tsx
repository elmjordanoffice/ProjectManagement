import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { asHeading } from '@almodeer/i18n';
import { Act, LargeThing, useLook, Words } from '../kit';
import { useTurns } from '../kit/parts/Unfolds';

/** The most characters that stand in the largest letters, and in a title's: about three lines of each. */
const MOST = { phone: { lead: 54, title: Infinity }, other: { lead: 100, title: 260 } };
const ID = 'subject';

/**
 * The title of a page that is about one thing somebody asked or wrote: their own words, in their own language, smaller the
 * more of them there are, and without the full stop a heading never has. A phone shows three lines, and all of them on a press.
 */
export function Subject({ words: written }: { words: string }) {
  const words = asHeading(written);
  const { layout, m } = useLook();
  const phone = layout === 'phone';
  const most = MOST[phone ? 'phone' : 'other'];
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const box = useRef<ComponentRef<typeof View>>(null);
  const turn = useTurns(box, open, setOpen);
  if (words.length <= most.lead) return <LargeThing says={{ lines: [words] }} record />;
  return (
    <View style={{ maxWidth: 760 }}>
      <View ref={box} id={ID}>
        <Words as={words.length <= most.title ? 'title' : 'name'} heading={1} landing balance={!phone} record={phone && !open ? 'longer' : 'whole'} onCut={setCut}>
          {words}
        </Words>
      </View>
      {phone && (cut || open) ? (
        <Act small opens={{ id: ID, open }} onPress={turn}>
          {open ? m.feel.showLess : m.feel.showAll}
        </Act>
      ) : null}
    </View>
  );
}
