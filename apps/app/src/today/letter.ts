import { useState } from 'react';
import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { clientLetter, type LetterQuestion, type Locale } from '@almodeer/i18n';
import type { QuestionFor } from '@almodeer/domain';
import type { MessageStep, Person } from '../kit';
import { local } from '../lib/local';
import { faceOf } from './faces';

interface Kept {
  subject: string;
  body: string;
  /** What it asks or answers, so that a letter about other questions is never taken for this one. */
  about: string;
  /** It was opened in the person's own email. */
  mailed: boolean;
  sentOn: string | null;
}

export interface LetterFrom {
  projectId: string;
  projectName: string;
  today: string;
  from: string;
  to: QuestionFor | null;
  /** The contract's language, which is the client's. */
  language: Locale;
  /** The questions in the page's order; with an answer each, the letter writes them back. */
  questions: readonly (LetterQuestion & { key: string })[];
}

export interface Letter {
  step: MessageStep;
  to: Person;
  subject: string;
  body: string;
  language: Locale;
  mailed: boolean;
  draft: () => void;
  change: (words: { subject: string; body: string }) => void;
  mail: () => void;
  sent: () => void;
  copy: () => void;
  /** Back to where it was before: a letter marked as sent is a draft again, and a draft is gone. */
  back: () => void;
}

const read = (key: string): Kept | null => {
  const words = local.get(key);
  try {
    return words ? (JSON.parse(words) as Kept) : null;
  } catch {
    return null;
  }
};

/**
 * The letter that asks the client what the contract leaves open, or writes their answers back. Code fills it from the
 * questions themselves; the person changes what they like and sends it from their own email, so the draft and its day are
 * kept on this device alone.
 */
export function useClientLetter({ projectId, projectName, today, from, to, language, questions }: LetterFrom): Letter {
  const answers = questions.length > 0 && questions.every((q) => q.answer);
  const at = `letter.${projectId}.${answers ? 'answers' : 'questions'}`;
  const about = questions.filter((q) => answers || !q.answer).map((q) => q.key).join(' ');
  const [, redraw] = useState(0);
  const held = read(at);
  // One that was sent on an earlier day, or asked other questions, is over: the button offers a new one.
  const kept = held && held.about === about && (held.sentOn === null || held.sentOn === today) ? held : null;
  const keep = (next: Kept | null) => {
    local.set(at, next && JSON.stringify(next));
    redraw((n) => n + 1);
  };
  const fresh = (): Kept => ({
    ...clientLetter(language, today, { project: projectName, party: to?.partyName ?? '', to: to?.person?.name ?? null, from, questions: answers ? questions : questions.filter((q) => !q.answer) }),
    about,
    mailed: false,
    sentOn: null,
  });
  const now = kept ?? fresh();
  return {
    step: kept ? (kept.sentOn ? 'sent' : 'drafted') : 'none',
    to: faceOf(to ? { name: to.person?.name ?? to.partyName, side: to.side } : undefined, ''),
    subject: now.subject,
    body: now.body,
    language,
    mailed: now.mailed,
    draft: () => keep(now),
    change: (words) => keep({ ...now, ...words }),
    mail: () => {
      keep({ ...now, mailed: true });
      void Linking.openURL(`mailto:?subject=${encodeURIComponent(now.subject)}&body=${encodeURIComponent(now.body)}`);
    },
    sent: () => keep({ ...now, sentOn: today }),
    copy: () => void Clipboard.setStringAsync(`${now.subject}\n\n${now.body}`),
    back: () => keep(kept?.sentOn ? { ...kept, sentOn: null } : null),
  };
}
