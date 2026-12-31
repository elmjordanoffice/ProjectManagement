import { View } from 'react-native';
import { reportPaperWords } from '@almodeer/i18n';
import { Go, NotSaved, useLook, Words, type Press } from '../kit';
import { OnFoot } from '../kit/sheet';

interface ApproveGoProps {
  /** Who approves it, in words, where the reader may not. */
  waits: string | null;
  /** What must be settled first: how much of it, and the way to the first. */
  settle: { words: string; to: Press } | null;
  words: { approve: string; approving: string };
  approve: { isPending: boolean; error: unknown };
  why: (error: unknown) => string | undefined;
  onApprove: () => void;
}

/**
 * What approving does, said before it is pressed to whoever may: under the button on a wide window, and over the sheet on a phone,
 * whose button floats. `writing`: what is approved while Deputy is still at work on it. `shows`: a link that is out already will show it,
 * which is said over this.
 */
export function SendsNothing({ writing, shows = false }: { writing?: string | null; shows?: boolean }) {
  const { before } = reportPaperWords(useLook().locale).go;
  return (
    <>
      {writing ? <Words as="note">{writing}</Words> : null}
      {shows ? null : (
        <Words as="note" tone="mute">
          {before}
        </Words>
      )}
    </>
  );
}

/** The one action of a draft: what must be settled first, one after the other, and then approving it. */
export function ApproveGo({ waits, settle, words, approve, why, onApprove }: ApproveGoProps) {
  const wide = useLook().layout === 'phone';
  if (waits) {
    const said = (
      <Words as="note" tone="mute">
        {waits}
      </Words>
    );
    return wide ? <OnFoot>{said}</OnFoot> : said;
  }
  if (settle)
    return (
      <Go wide={wide} landing="approve" {...settle.to}>
        {settle.words}
      </Go>
    );
  const failed = approve.error ? <NotSaved error={approve.error} why={why(approve.error)} /> : null;
  return (
    <View style={wide ? { rowGap: 10 } : { flexShrink: 1, flexDirection: 'row', alignItems: 'center', columnGap: 14 }}>
      {failed && wide ? <OnFoot message>{failed}</OnFoot> : failed}
      <Go wide={wide} landing="approve" waiting={approve.isPending} onPress={onApprove}>
        {approve.isPending ? words.approving : words.approve}
      </Go>
    </View>
  );
}
