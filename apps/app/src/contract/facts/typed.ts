/** The fields of a fact as a person fills them in, when it is changed and when it is added by hand. */
import type { ContractItemKind } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';
import { parseDay } from '../../lib/dates';
import { fieldSpecs, fromDraft, TITLE_FIELD, type Draft, type FieldSpec } from '../../screens/reading/fields';

/** What was typed as the fields that are kept, or what is wrong with each. A day is typed as people write it, and kept as the calendar has it. */
export const typedFields = (m: Messages, kind: ContractItemKind, draft: Draft): ReturnType<typeof fromDraft> =>
  fromDraft(m, kind, Object.fromEntries(fieldSpecs(kind).map(({ key, type }) => [key, type === 'date' ? (parseDay(String(draft[key] ?? '')) ?? draft[key]!) : draft[key]!])));

/**
 * What is asked of a fact that is typed: what names it first, then what it can't be kept without, then the rest. Whether a test can be
 * checked without judgement is Deputy's to say of the tests that it reads. Whoever types one means it to be checked.
 */
export const askedOf = (kind: ContractItemKind): FieldSpec[] => {
  const rank = ({ key, optional }: FieldSpec) => (optional ? 2 : key === TITLE_FIELD[kind] ? 0 : 1);
  return fieldSpecs(kind)
    .filter(({ key }) => key !== 'measurable')
    .sort((a, b) => rank(a) - rank(b));
};
