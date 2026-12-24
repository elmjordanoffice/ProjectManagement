import { useState, type ReactNode } from 'react';
import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { MessageButton, MessagePanel, useLook, type Person } from '../kit';
import { kept } from '../lib/kept';
import { useKeptKey } from '../lib/useKept';

interface Letter {
  subject: string;
  body: string;
}

/**
 * A few words to whoever answers for a benefit, drafted from what its page says. The app sends nothing: it opens them in
 * the reader's own email or copies them, and then they say that it went. That is kept on this device for these words, so
 * once the benefit says something else the message is new.
 */
export function useLetter(key: string, name: string, to: Person, letter: Letter): { button: ReactNode; panel: ReactNode } {
  const { locale } = useLook();
  const place = useKeptKey(`letter.benefit.${key}`);
  const written = JSON.stringify([letter.subject, letter.body]);
  const [mine, setMine] = useState<(Letter & { from: string }) | null>(null);
  const [sent, setSent] = useState(() => kept.get(place));
  const [open, setOpen] = useState(false);
  const [mailed, setMailed] = useState(false);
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
    button: (
      <MessageButton
        name={name}
        as="act"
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
        to={to}
        subject={subject}
        body={body}
        language={locale}
        onChange={(words) => setMine({ from: written, ...words })}
        mailed={mailed}
        onMail={() => {
          setMailed(true);
          void Linking.openURL(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replaceAll('\n', '\r\n'))}`).catch(() => undefined);
        }}
        onSent={() => {
          keep(written);
          setOpen(false);
        }}
        onCopy={() => void Clipboard.setStringAsync(`${subject}\n\n${body}`)}
      />
    ),
  };
}
