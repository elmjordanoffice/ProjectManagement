import { useState } from 'react';
import { View } from 'react-native';
import { OWN_WORDS_MAX } from '@almodeer/domain';
import type { ReviewPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useDraft } from '../../drafts/useDraft';
import { Done, Field, Go, NotSaved, useLook } from '../../kit';
import type { PrivateReview } from '../data';
import type { Keep } from './useKeep';

/** What the reader would do differently, in their own words, before any evidence. Nothing is saved until the button is pressed; what was typed stays until it is, in this tab's memory and never on the device. */
export function OwnWords({ review, w, keeping: { keep, going, refused } }: { review: PrivateReview; w: ReviewPageWords; keeping: Keep }) {
  const { layout } = useLook();
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const kept = review.ownWords ?? '';
  const draft = useDraft<string | null>('review', review.id, null, { holds: (typed) => typed !== null && typed !== kept });
  const words = draft.written ?? kept;
  const same = words.trim() === kept.trim();
  const long = words.length > OWN_WORDS_MAX;
  /** They stand on the page before the server has them, and are saved once it does. */
  const waiting = going === 'words';
  const save = async () => {
    const back = await keep('words', { ownWords: words.trim() || null }, words.trim() ? w.own.saved : w.own.emptied, { onBack: () => draft.write(words) });
    if (!back) return;
    draft.change((now) => (now === words ? null : now));
    setUndo(() => back);
  };
  return (
    <View style={{ gap: 16 }}>
      <Brought of={draft} />
      <Field label={w.own.label} kind="lines" help={w.own.help} error={long ? w.tooLong(words.length, OWN_WORDS_MAX) : null} value={words} onChange={draft.write} />
      {refused?.part === 'words' ? <NotSaved error={refused.error} /> : null}
      {same && kept && !waiting ? (
        <Done words={w.own.saved} undo={undo ?? undefined} landing="own-words" />
      ) : (
        <Go onPress={() => void save()} notYet={same && !waiting ? w.own.first : undefined} waiting={waiting} wide={layout === 'phone' && (!same || waiting)} landing="own-words">
          {w.own.save}
        </Go>
      )}
    </View>
  );
}
