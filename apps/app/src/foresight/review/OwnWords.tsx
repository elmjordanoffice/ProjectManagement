import { useState } from 'react';
import { View } from 'react-native';
import { OWN_WORDS_MAX } from '@almodeer/domain';
import type { ReviewPageWords } from '@almodeer/i18n';
import { Done, Field, Go, NotSaved, useLook } from '../../kit';
import { useKeptDraft } from '../../task/drafts';
import type { PrivateReview } from '../data';
import type { Keep } from './useKeep';

const written = (draft: string | null): boolean => draft !== null;

/** What the reader would do differently, in their own words, before any evidence. Nothing is kept until the button is pressed, and what was typed stays until it is. */
export function OwnWords({ review, w, keeping: { keep, going, refused } }: { review: PrivateReview; w: ReviewPageWords; keeping: Keep }) {
  const { layout } = useLook();
  const [draft, change] = useKeptDraft<string | null>(`review:${review.id}`, null, written);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const kept = review.ownWords ?? '';
  const words = draft ?? kept;
  const same = words.trim() === kept.trim();
  const long = words.length > OWN_WORDS_MAX;
  const save = async () => {
    const back = await keep('words', { ownWords: words.trim() || null }, words.trim() ? w.own.saved : w.own.emptied, { onBack: () => change(() => words) });
    if (!back) return;
    change((now) => (now === words ? null : now));
    setUndo(() => back);
  };
  return (
    <View style={{ gap: 16 }}>
      <Field label={w.own.label} kind="lines" help={w.own.help} error={long ? w.tooLong(words.length, OWN_WORDS_MAX) : null} value={words} onChange={(next) => change(() => next)} />
      {refused?.part === 'words' ? <NotSaved error={refused.error} /> : null}
      {same && kept ? (
        <Done words={w.own.saved} undo={undo ?? undefined} landing="own-words" />
      ) : (
        <Go onPress={() => void save()} notYet={same ? w.own.first : undefined} waiting={going === 'words'} wide={layout === 'phone' && !same} landing="own-words">
          {w.own.save}
        </Go>
      )}
    </View>
  );
}
