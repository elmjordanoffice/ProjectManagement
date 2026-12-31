/** Changing a fact, and leaving one out: each in a panel of its own, with the document's words over it. */
import { useState } from 'react';
import { View } from 'react-native';
import { itemTitle, REVIEW_REJECTION_REASONS, type AnyItem, type ReviewRejectionReason } from '@almodeer/domain';
import { byHandWords, contractPaperWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Acts, Choices, Field, Go, NotSaved, Panel, Quote, useLook, Words } from '../../kit';
import { whyNot } from '../../money/why';
import { fieldLabel, fieldSpecs, formatField, toDraft, type Draft, type DraftErrors } from '../../screens/reading/fields';
import { useWrittenOver } from '../../registers/Stands';
import { useTold } from '../../registers/useCorrection';
import { ClauseField, useClause, type FindClause } from '../byHand/useClause';
import { clauseSource, citedAt } from '../clauses';
import { quotedIn } from '../quoted';
import { OneField } from './OneField';
import { askedOf, typedFields } from './typed';
import type { Fact, Facts } from './useFacts';

export const asItem = (fact: Pick<Fact, 'kind' | 'fields'>): AnyItem => ({ kind: fact.kind, fields: fact.fields }) as AnyItem;

/** What a message calls it once its panel has gone; an agreement may have no subject. */
const nameOf = (fact: Fact): string | undefined => itemTitle(asItem(fact)) || undefined;

/** The words that a fact was read from. */
function From({ fact }: { fact: Fact }) {
  const { locale } = useLook();
  const c = fact.citations[0];
  const source = c ? clauseSource(locale, citedAt(c)) : null;
  return c ? <Quote of={quotedIn(c.passageText, c.quote, c.language)} {...(source ? { source } : {})} /> : null;
}

/** What it is changed for, beside its own fields: no field of a fact has this name. */
const WHY = '(why)';

/** `title` names it where the page calls it something else than a fact. `find` finds another clause for one that was added by hand. */
export function ChangeFact({ fact, of, title, find = null, onClose, onDone }: { fact: Fact; of: Facts; title?: string; find?: FindClause; onClose: () => void; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = contractPaperWords(locale).change;
  const byHand = fact.origin === 'manual';
  const specs = byHand ? askedOf(fact.kind) : fieldSpecs(fact.kind);
  const called = title ?? w.title;
  const clause = useClause(find, called, byHand ? fact.citations : []);
  const form = useWrittenOver<Draft>(
    'factChange',
    fact.id,
    fact.version,
    { ...toDraft(asItem(fact)), [WHY]: '' },
    { ...Object.fromEntries(specs.map(({ key }) => [key, { label: fieldLabel(m, fact.kind, key), said: formatField(m, locale, asItem(fact), key) }])), [WHY]: { label: w.why, said: null } },
  );
  const { draft } = form;
  const why = String(draft[WHY]);
  const told = useTold(fact);
  const [errors, setErrors] = useState<DraftErrors>({});
  const save = async () => {
    const read = typedFields(m, fact.kind, draft);
    if ('errors' in read) return setErrors(read.errors);
    // Somebody may have said that it is so, or left it out, and changed nothing of what it says.
    const version = told.of.reviewStatus === fact.reviewStatus ? form.version : told.of.version;
    if (await of.say([{ id: fact.id, version }], { action: 'correct', fields: read.fields, ...(clause.changed ? { clauses: clause.kept } : {}), ...(why.trim() ? { note: why.trim() } : {}) })) {
      form.done();
      return onDone();
    }
    form.refused();
    told.refused();
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      about={title ?? nameOf(fact)}
      {...(clause.step ?? {
        title: called,
        foot: (
          <>
            {of.failed?.id === fact.id ? <NotSaved error={of.failed.error} why={of.elsewhere ? (form.why ?? contractPaperWords(locale).elsewhere) : whyNot(m, of.failed.error)} /> : null}
            <Acts>
              <Go waiting={of.busy.includes(fact.id)} onPress={() => void save()}>
                {w.save}
              </Go>
            </Acts>
          </>
        ),
        children: (
          <View style={{ gap: 20 }}>
            <View style={{ gap: 8 }}>
              {byHand ? null : <From fact={fact} />}
              <Words as="note" tone="mute">
                {byHand ? byHandWords(locale).keeps : w.keeps}
              </Words>
            </View>
            <Brought of={form} changed={form.clashes.length > 0} />
            {specs.map((spec) => (
              <View key={spec.key}>
                <OneField
                  kind={fact.kind}
                  spec={spec}
                  value={draft[spec.key] ?? ''}
                  error={errors[spec.key] ?? null}
                  onChange={(value) => {
                    form.set({ [spec.key]: value });
                    setErrors(({ [spec.key]: _fixed, ...rest }) => rest);
                  }}
                />
                {form.under(spec.key)}
              </View>
            ))}
            {byHand && find ? <ClauseField of={clause} /> : null}
            <Field label={w.why} help={w.whyHelp} kind="lines" value={why} onChange={(next) => form.set({ [WHY]: next })} />
          </View>
        ),
      })}
    />
  );
}

const NO_REASON: { reason: ReviewRejectionReason | null; note: string } = { reason: null, note: '' };

export function LeaveOut({ fact, of, onClose, onDone }: { fact: Fact; of: Facts; onClose: () => void; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = contractPaperWords(locale).leave;
  const form = useForm('factAside', fact.id, NO_REASON);
  const { reason, note } = form.written;
  const change = contractPaperWords(locale).change;
  const told = useTold(fact);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      about={nameOf(fact)}
      foot={
        <>
          {of.failed?.id === fact.id ? <NotSaved error={of.failed.error} why={of.elsewhere ? contractPaperWords(locale).elsewhere : undefined} /> : null}
          <Acts>
            <Go
              waiting={of.busy.includes(fact.id)}
              notYet={reason ? null : w.needs}
              onPress={() => {
                if (reason) void of.say([told.of], { action: 'reject', reason, ...(note.trim() ? { note: note.trim() } : {}) }).then((done) => (done ? (form.letGo(), onDone()) : told.refused()));
              }}
            >
              {w.do}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <From fact={fact} />
          <Words as="note" tone="mute">
            {w.keeps}
          </Words>
        </View>
        <Brought of={form} />
        <View style={{ gap: 8 }}>
          <Words as="note" weight="600">
            {w.reason}
          </Words>
          <Choices label={w.reason} choices={REVIEW_REJECTION_REASONS.map((id) => ({ id, words: m.review.rejectReasons[id] }))} chosen={reason} onChoose={(next) => form.set({ reason: next })} />
        </View>
        <Field label={change.why} help={change.whyHelp} kind="lines" value={note} onChange={(next) => form.set({ note: next })} />
      </View>
    </Panel>
  );
}
