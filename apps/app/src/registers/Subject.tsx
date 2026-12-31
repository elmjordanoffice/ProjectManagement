import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { asHeading } from '@almodeer/i18n';
import { Act, LargeThing, useLook, Words } from '../kit';
import { useTurns } from '../kit/parts/Unfolds';

/** The most characters of it that are the page's title: about three lines of its letters. */
const MOST = { phone: 80, other: 150 };
const ID = 'subject';

const useLeads = (words: string) => words.length <= MOST[useLook().layout === 'phone' ? 'phone' : 'other'];

/**
 * The title of a page that is about one thing somebody asked or wrote: their own words, in their own language, and without
 * the full stop a heading never has. More words than a title holds leave it to the page's name, and stand in `SubjectWhole`.
 */
export function Subject({ words: written, name, line }: { words: string; name: string; line: ReactNode }) {
  const words = asHeading(written);
  const leads = useLeads(words);
  return <LargeThing says={{ lines: [leads ? words : name] }} record={leads} line={line} />;
}

/** The words that were too many for the title, all of them. A phone shows three lines, and the rest on a press. */
export function SubjectWhole({ words: written }: { words: string }) {
  const words = asHeading(written);
  const { layout, m } = useLook();
  const phone = layout === 'phone';
  const leads = useLeads(words);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const box = useRef<ComponentRef<typeof View>>(null);
  const turn = useTurns(box, open, setOpen);
  if (leads) return null;
  return (
    <View style={{ maxWidth: 760, marginBottom: phone ? 14 : 20 }}>
      <View ref={box} id={ID}>
        <Words as="name" heading={2} balance={!phone} record={phone && !open ? 'longer' : 'whole'} onCut={setCut}>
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
