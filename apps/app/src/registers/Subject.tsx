import { useState } from 'react';
import { View } from 'react-native';
import { Act, LargeThing, useLook, Words } from '../kit';

/** The most characters that stand in the largest letters, and in a title's: about three lines of each. */
const MOST = { phone: { lead: 54, title: Infinity }, other: { lead: 100, title: 260 } };
const ID = 'subject';

/**
 * The title of a page that is about one thing somebody asked or wrote: their own words, in their own language, smaller the
 * more of them there are. A phone shows three lines, and all of them on a press.
 */
export function Subject({ words, whole, less }: { words: string; whole: string; less: string }) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  const most = MOST[phone ? 'phone' : 'other'];
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  if (words.length <= most.lead) return <LargeThing says={{ lines: [words] }} record />;
  return (
    <View style={{ maxWidth: 760 }}>
      <Words id={ID} as={words.length <= most.title ? 'title' : 'name'} heading={1} landing balance={!phone} record={phone && !open ? 'longer' : 'whole'} onCut={setCut}>
        {words}
      </Words>
      {cut || open ? (
        <Act small opens={{ id: ID, open }} onPress={() => setOpen(!open)}>
          {open ? less : whole}
        </Act>
      ) : null}
    </View>
  );
}
