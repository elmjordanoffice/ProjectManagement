/** One thing of an entry in the registers, changed where it stands in a table: what it is called, who answers for it, its date, or its words. */
import { asksIfHeld, dateThatMatters, pastItsDate, riskNeedsAttention, type EntryFields, type RiskRating } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { EntriesData, Entry } from '../../../registers/data';
import { refreshRegisters } from '../../../registers/refresh';
import type { Kind } from '../types';

/** What a table can change of an entry, by the kind's own fields. */
export interface EntrySet {
  title: string;
  owner: Entry['owner'];
  verifier: Entry['verifier'];
  reviewOn: string | null;
  confirmBy: string | null;
  neededBy: string | null;
  response: string | null;
  action: string | null;
  cause: string | null;
  effect: string | null;
  impact: string | null;
  earlySign: string | null;
}
/** Only what is changed, each under its own name: a second change to the same thing takes the place of the first, and one to another thing doesn't. */
export type EntryInput = { entryId: string } & Partial<EntrySet>;

const setBy = ({ entryId: _, ...set }: EntryInput): Partial<EntrySet> => set;
const find = (answer: EntriesData, id: string) => answer.entries.find((e) => e.id === id);

/** What it holds now of the things an input changes. */
function held(e: Entry, input: EntryInput): Partial<EntrySet> {
  const fields = e.fields as Partial<EntrySet>;
  const own = { title: e.title, owner: e.owner, verifier: e.verifier, reviewOn: e.reviewOn };
  return Object.fromEntries(Object.keys(setBy(input)).map((key) => [key, key in own ? own[key as keyof typeof own] : (fields[key as keyof EntrySet] ?? null)]));
}

/** The change as the server takes it: people by their ids, and an entry's own columns apart from its kind's fields. */
export function sentOf(input: EntryInput): { entry: { title?: string; ownerPersonId?: string | null; reviewOn?: string | null }; fields: Record<string, string | null> } {
  const { title, owner, verifier, reviewOn, ...fields } = setBy(input);
  return {
    entry: { ...(title === undefined ? null : { title }), ...(owner === undefined ? null : { ownerPersonId: owner?.id ?? null }), ...(reviewOn === undefined ? null : { reviewOn }) },
    fields: { ...(fields as Record<string, string | null>), ...(verifier === undefined ? null : { whoCanConfirm: verifier?.id ?? null }) },
  };
}

/** The entry as it stands with the change, with what the same rules as the server's make of it: its date, whether that has passed, and whether it needs attention. */
export function withChange(e: Entry, input: EntryInput, today: string): Entry {
  const { title = e.title, owner = e.owner, verifier = e.verifier, reviewOn = e.reviewOn } = input;
  const fields = { ...e.fields, ...sentOf(input).fields } as EntryFields;
  const read = { kind: e.kind, status: e.status, reviewOn, fields: fields as Record<string, unknown> };
  // Whether the work that rests on it is done is known only where it was asked about before.
  const asks = asksIfHeld(read, e.asksIfHeld, today);
  const { likelihood = null, impact = null, response = null } = fields as { likelihood?: RiskRating | null; impact?: RiskRating | null; response?: string | null };
  return {
    ...e,
    title,
    owner,
    verifier,
    reviewOn,
    fields,
    dueOn: dateThatMatters(read),
    asksIfHeld: asks,
    pastItsDate: e.state === 'confirmed' && !asks && pastItsDate(read, today),
    needsAttention: e.needsAttention === null ? null : riskNeedsAttention({ status: e.status, likelihood, impact, ownerOnProject: owner?.onProject ?? false, response, reviewOn }, today),
  };
}

export const entryChange: Kind<EntryInput, AppRouterOutputs['registers']['change'], 'registers.entries'> = {
  record: ({ entryId }) => entryId,
  home: 'registers.entries',
  draw: (answer, input) => (answer.today === null ? answer : { ...answer, entries: answer.entries.map((e) => (e.id === input.entryId ? withChange(e, input, answer.today) : e)) }),
  see: (answer, input) => {
    const e = find(answer, input.entryId);
    return e ? { version: e.version, set: held(e, input) } : null;
  },
  send: (client, input, version) => client.registers.change.mutate({ entryId: input.entryId, version, ...sentOf(input) }),
  reached: ({ version }) => version,
  back: (answer, input) => {
    const e = find(answer, input.entryId);
    return e ? { entryId: input.entryId, ...held(e, input) } : null;
  },
  reread: refreshRegisters,
  refusals: (m) => ({ changedElsewhere: m.contractErrors.changedElsewhere }),
};
