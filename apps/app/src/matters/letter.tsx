/**
 * A letter that code writes from the project's own records and a person sends from their own email
 * (docs/ui/pages/paper.md, "What the papers share"). The app sends nothing: it opens the letter in their email or copies it,
 * and then they say that it went. That is kept on this device, for these words: once they change, the letter is new.
 */
import { useState, type ReactNode } from 'react';
import { Linking } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { MessageButton, MessagePanel, type MessageButtonProps, type Person } from '../kit';
import { kept } from '../lib/kept';
import { useKeptKey } from '../lib/useKept';

export interface Letter {
  to: Person;
  /** The contract's language, not the reader's. */
  language: Locale;
  subject: string;
  body: string;
}

/** `onSent`: what else is true once somebody has said that it went. */
export function useLetter(key: string, letter: Letter, onSent?: () => void): { button: (as: Pick<MessageButtonProps, 'name' | 'as' | 'wide' | 'small'>) => ReactNode; panel: ReactNode; /** It is being read, in the place of whatever panel its button is in. */ reading: boolean } {
  const place = useKeptKey(`letter.${key}`);
  const written = JSON.stringify([letter.subject, letter.body]);
  const [mine, setMine] = useState<{ from: string; subject: string; body: string } | null>(null);
  const [sent, setSent] = useState(() => kept.get(place));
  const [open, setOpen] = useState(false);
  const [mailed, setMailed] = useState(false);
  // What was changed in a letter goes once its records say something else.
  const draft = mine?.from === written ? mine : null;
  const { subject, body } = draft ?? letter;
  const keep = (as: string | null) => {
    kept.set(place, as);
    setSent(as);
  };
  const read = () => {
    setMine({ from: written, subject, body });
    setOpen(true);
  };
  return {
    reading: open,
    button: (as) => (
      <MessageButton
        {...as}
        step={sent === written ? 'sent' : draft ? 'drafted' : 'none'}
        onDraft={read}
        onRead={read}
        onUndo={() => {
          keep(null);
          setMailed(false);
          if (sent !== written) setMine(null);
        }}
      />
    ),
    panel: (
      <MessagePanel
        open={open}
        onClose={() => setOpen(false)}
        to={letter.to}
        subject={subject}
        body={body}
        language={letter.language}
        onChange={(to) => setMine({ from: written, ...to })}
        mailed={mailed}
        onMail={() => {
          setMailed(true);
          void Linking.openURL(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replaceAll('\n', '\r\n'))}`).catch(() => undefined);
        }}
        onSent={() => {
          keep(written);
          setOpen(false);
          onSent?.();
        }}
      />
    ),
  };
}
