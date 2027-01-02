import type { ChangePart } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import type { ChangePage } from '../../../money/data';
import type { ExportAsked } from '../../ExportPanel';
import type { Asker, RequestInput } from '../contract';
import type { ScopeEdge } from '../compose';

/** One request as its page is handed it, so that it can be looked at without a server. */

export type RequestDocument = NonNullable<ChangePage['document']>;
export type RequestDecision = ChangePage['decisions'][number];

export interface ChangeSeen {
  page: ChangePage;
  /** The project is archived: everything is read and nothing changed. */
  readOnly: boolean;
  /** What a request is weighed against: the paper that is missing, and the clauses a request follows. Null where they couldn't be read: then nothing is said of them. */
  edge: ScopeEdge | null;
  askers: readonly Asker[];
  /** The language its change request is shown in. */
  language: Locale;
  /** Where the work runs in sprints: whether a request in scope or a signed change can join the backlog, or the item that it became. */
  backlog: { canAdd: boolean; added: { id: string; name: string } | null } | null;
  /** The signed copy that is kept beside its change request, and whether one can be added. */
  signed: { fileId: string | null; canAttach: boolean };
}

export type SharedWith = 'team' | 'sponsor' | 'observer';
export type Ending = 'signed' | 'declined' | 'withdrawn';

/** What its buttons do. Each is done when it resolves, with the page read again. */
export interface ChangeActs {
  /** At the version the person last saw: the server refuses an older one. */
  reword: (version: number, input: Omit<RequestInput, 'origin'>) => Promise<void>;
  setAssessBy: (day: string) => Promise<void>;
  askDeputy: () => Promise<void>;
  answer: (optionId: string, reason: string) => Promise<void>;
  /** The client answered: another answer takes the place of this one. */
  answerAgain: () => Promise<void>;
  toBacklog: () => Promise<void>;
  /** Writes the change request again after it was cancelled. */
  compose: () => Promise<void>;
  /** The words of the change request, over the version of it that the person saw last. */
  write: (version: number, input: { change: string; effects: RequestDocument['effects'] }) => Promise<void>;
  approve: () => Promise<void>;
  reopen: () => Promise<void>;
  cancel: () => Promise<void>;
  sent: (input: { on: string; share: readonly SharedWith[] }) => Promise<void>;
  ended: (input: { outcome: Ending; on: string }) => Promise<void>;
  file: (asked: ExportAsked) => Promise<{ url: string }>;
  /** The words of the change request, to copy. */
  text: () => Promise<string>;
  /** Once it is signed: the project has this part of it now, or it was set aside; with null, it waits again. */
  carry: (part: ChangePart, as: 'done' | 'aside' | null) => Promise<void>;
  read: (language: Locale) => void;
}
