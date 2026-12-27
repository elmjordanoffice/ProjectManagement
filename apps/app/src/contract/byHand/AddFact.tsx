/**
 * Adding a fact of the contract by hand (docs/living-plans.md 4.5): what it says, and the clause that says it for whoever knows it. A
 * deliverable asks for what is known first, its name, its day and how it is accepted; the rest of it is filled in where it is changed.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { ITEM_FIELDS, itemTitle, type AnyItem, type ContractItemKind } from '@almodeer/domain';
import { byHandWords, handAdded } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { DayField, Field, Go, Panel, PickField, useLook, Words } from '../../kit';
import { useSaving } from '../../lib/useSaving';
import { Refused } from '../../registers/Refused';
import type { Back } from '../../registers/useSaid';
import { fieldLabel, TITLE_FIELD, type Draft, type DraftErrors, type FieldSpec } from '../../screens/reading/fields';
import { OneField } from '../facts/OneField';
import { askedOf, typedFields } from '../facts/typed';
import { ClauseField, useClause, type FindClause, type NamedClause } from './useClause';

export interface TypedFact {
  kind: ContractItemKind;
  fields: Record<string, unknown>;
  /** How a deliverable is accepted, which becomes its first check. */
  acceptedWhen: string | null;
  clause: Pick<NamedClause, 'passageId' | 'quote'> | null;
}

/** How a deliverable is accepted, beside its own fields: none of them has this name. */
const ACCEPTED = '(accepted)';
/** What the server keeps of one field. */
const LONGEST = 600;
/** Nothing typed yet. */
const none = (kind: ContractItemKind): Draft => ({ ...Object.fromEntries(Object.keys(ITEM_FIELDS[kind].shape).map((key) => [key, ''])), ...(kind === 'acceptance_criterion' ? { measurable: true } : {}), ...(kind === 'deliverable' ? { [ACCEPTED]: '' } : {}) });

export interface AddFactProps {
  kind: ContractItemKind;
  /** The deliverables by name, for what a test can be about. */
  deliverables?: readonly string[];
  find: FindClause;
  add: (fact: TypedFact) => Promise<Back>;
  onClose: () => void;
  onDone: (words: string, back: Back) => void;
}

export function AddFact({ kind, deliverables = [], find, add, onClose, onDone }: AddFactProps) {
  const { locale, m } = useLook();
  const w = byHandWords(locale);
  const title = w.titles[kind];
  const form = useForm<Draft>('newFact', kind, none(kind), {
    // The deliverable that a test was for may be gone since.
    brings: (was) => (kind === 'acceptance_criterion' && !deliverables.includes(String(was.deliverable)) ? { ...was, deliverable: '' } : was),
  });
  const { written } = form;
  const [errors, setErrors] = useState<DraftErrors>({});
  const clause = useClause(find, title);
  const { busy, error, save } = useSaving();
  // What a test is about is asked where there is something to choose from, and has its answer already: every one of them.
  const asks = askedOf(kind).filter(({ key }) => kind !== 'acceptance_criterion' || key !== 'deliverable' || deliverables.length > 0);
  const free = asks.filter(({ optional }) => optional && kind !== 'acceptance_criterion');
  const said = (key: string) => String(written[key] ?? '');
  const set = (key: string, value: string | boolean) => {
    form.set({ [key]: typeof value === 'string' ? value.slice(0, LONGEST) : value });
    setErrors(({ [key]: _fixed, ...rest }) => rest);
  };
  // What names it comes first. An agreement is known by any one of its own.
  const missing = kind === 'agreement' ? (asks.some(({ key }) => said(key).trim()) ? null : w.needsOne) : said(TITLE_FIELD[kind]).trim() ? null : kind === 'deliverable' ? w.deliverable.needs : w.needs;
  const keep = () => {
    const read = typedFields(m, kind, written);
    if ('errors' in read) return setErrors(read.errors);
    save(async () => {
      const back = await add({ kind, fields: read.fields, acceptedWhen: said(ACCEPTED).trim() || null, clause: clause.named && { passageId: clause.named.passageId, quote: clause.named.quote } });
      form.letGo();
      onDone(handAdded(locale, kind, itemTitle({ kind, fields: read.fields } as AnyItem)), back);
    });
  };
  const fieldOf = (spec: FieldSpec) => {
    const { key } = spec;
    if (kind === 'acceptance_criterion' && key === 'deliverable')
      return <PickField key={key} label={fieldLabel(m, kind, key)} none={w.every} chosen={said(key)} onChoose={(name) => set(key, name)} groups={[[{ id: '', words: w.every }], deliverables.map((name) => ({ id: name, words: name, record: true }))]} />;
    return <OneField key={key} kind={kind} spec={spec} value={written[key] ?? ''} pick={w.pick} error={errors[key] ?? null} onChange={(value) => set(key, value)} />;
  };
  const typed = (key: string) => ({ value: said(key), onChange: (value: string) => set(key, value), error: errors[key] ?? null });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      {...(clause.step ?? {
        title,
        foot: (
          <>
            {error ? <Refused error={error} /> : null}
            <Go wide waiting={busy} notYet={missing} onPress={keep}>
              {w.save}
            </Go>
          </>
        ),
        children: (
          <View style={{ gap: 22 }}>
            <Brought of={form} />
            {kind === 'deliverable' ? (
              <>
                <Field label={w.deliverable.name} {...typed('title')} />
                <DayField label={w.deliverable.day} {...typed('dueDate')} />
                <Field label={w.deliverable.accepted} kind="lines" help={w.deliverable.acceptedHelp} {...typed(ACCEPTED)} />
              </>
            ) : (
              <>
                {asks.filter((spec) => !free.includes(spec)).map(fieldOf)}
                {free.length ? (
                  <Words as="note" tone="mute">
                    {w.rest}
                  </Words>
                ) : null}
                {free.map(fieldOf)}
              </>
            )}
            {find ? <ClauseField of={clause} /> : null}
          </View>
        ),
      })}
    />
  );
}
