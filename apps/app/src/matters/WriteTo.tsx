import { useState, type ReactNode } from 'react';
import { Linking } from 'react-native';
import { ownLetter } from '@almodeer/i18n';
import { MessagePanel, useLook, type PanelProps, type Person } from '../kit';
import { useSession } from '../state/session';
import { mailTo } from '../team/useTeam';

interface To {
  to: Person;
  email: string;
  /** What it is about, as its subject: the project the reader is on, unless it is of none. */
  about?: string;
}

/**
 * A message of the reader's own to somebody: the greeting and their name are there, and the rest is theirs to write. It goes
 * from their own email or is copied, with the address beside it for whoever reads their mail elsewhere.
 */
export function WritePanel({ to, email, about, onClose, back, open = true }: To & Pick<PanelProps, 'onClose' | 'back'> & { open?: boolean }) {
  const { locale } = useLook();
  const { me, project } = useSession();
  const [{ subject, body }, setLetter] = useState(() => ownLetter(locale, { about: about ?? project?.name ?? '', to: to.name, from: me.user.name }));
  return (
    <MessagePanel
      open={open}
      onClose={onClose}
      {...(back ? { back } : null)}
      to={to}
      address={email}
      subject={subject}
      body={body}
      language={locale}
      onChange={setLetter}
      onMail={() => void Linking.openURL(mailTo(email, { subject, body })).catch(() => undefined)}
    />
  );
}

/** The same behind a button of the page, which is given what opens it. */
export function WriteTo({ children, ...to }: To & { children: (open: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {children(() => setOpen(true))}
      <WritePanel {...to} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
