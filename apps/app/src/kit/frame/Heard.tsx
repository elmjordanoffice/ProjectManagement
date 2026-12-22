import { isWeb } from '../../ui/web';
import { HEARD, Words } from '../Words';

/** Words that only a screen reader needs on the web, because the eye has them from where a thing stands. */
export function Heard({ children }: { children: string }) {
  return isWeb ? <Words style={HEARD}>{children}</Words> : null;
}

/**
 * What is heard of a button or a link that shows only part of it, or shows it in pieces: `label` goes on it, `words` inside
 * it, and what it shows is hidden from the screen reader. On the web the name so comes from what the button holds, as the
 * words on it do, and a person who speaks to their computer can say what they see. A phone's app takes a label alone.
 * Where some of what is shown is read as it stands, `ahead` is only what comes before it.
 */
export function heardAs(said: string | null, ahead = said) {
  return { label: isWeb || said === null ? undefined : said, words: ahead === null ? null : <Heard>{ahead}</Heard>, hidden: said === null ? undefined : true };
}
