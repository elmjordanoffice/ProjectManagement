/** Changing a fact, and leaving one out: each in a panel of its own, with the document's words over it. */
import { useState } from 'react';
import { View } from 'react-native';
import { REVIEW_REJECTION_REASONS, type AnyItem, type ReviewRejectionReason } from '@almodeer/domain';
import { contractPaperWords } from '@almodeer/i18n';
import { Acts, Answers, Choices, DayField, Field, Go, NotSaved, Panel, PickField, Quote, useLook, Words } from '../../kit';
import { parseDay } from '../../lib/dates';
import { enumLabel, fieldLabel, fieldSpecs, fromDraft, toDraft, type Draft, type DraftErrors, type FieldSpec } from '../../screens/reading/fields';
import { clauseSource, citedAt } from '../clauses';
import { quotedIn } from '../quoted';
import type { Fact, Facts } from './useFacts';

export const asItem = (fact: Pick<Fact, 'kind' | 'fields'>): AnyItem => ({ kind: fact.kind, fields: fact.fields }) as AnyItem;

/** The words that a fact was read from. */
function From({ fact }: { fact: Fact }) {
  const { locale } = useLook();
  const c = fact.citations[0];
  const source = c ? clauseSource(locale, citedAt(c)) : null;
  return c ? <Quote of={quotedIn(c.passageText, c.quote, c.language)} {...(source ? { source } : {})} /> : null;
}

export function ChangeFact({ fact, of, onClose, onDone }: { fact: Fact; of: Facts; onClose: () => void; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = contractPaperWords(locale).change;
  const [draft, setDraft] = useState<Draft>(() => toDraft(asItem(fact)));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [why, setWhy] = useState('');
  const save = async () => {
    // A day is typed as people write it, and kept as the calendar has it.
    const typed = Object.fromEntries(fieldSpecs(fact.kind).map((f) => [f.key, f.type === 'date' ? (parseDay(String(draft[f.key] ?? '')) ?? draft[f.key]!) : draft[f.key]!]));
    const read = fromDraft(m, fact.kind, typed);
    if ('errors' in read) return setErrors(read.errors);
    if (await of.say([fact], { action: 'correct', fields: read.fields, ...(why.trim() ? { note: why.trim() } : {}) } as Parameters<Facts['say']>[1])) onDone();
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {of.failed?.id === fact.id ? <NotSaved error={of.failed.error} why={of.elsewhere ? contractPaperWords(locale).elsewhere : undefined} /> : null}
          <Acts>
            <Go waiting={of.busy.includes(fact.id)} onPress={() => void save()}>
              {w.save}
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
        {fieldSpecs(fact.kind).map((spec) => (
          <OneField
            key={spec.key}
            spec={spec}
            fact={fact}
            value={draft[spec.key] ?? ''}
            error={errors[spec.key] ?? null}
            onChange={(value) => {
              setDraft((was) => ({ ...was, [spec.key]: value }));
              setErrors(({ [spec.key]: _fixed, ...rest }) => rest);
            }}
          />
        ))}
        <Field label={w.why} help={w.whyHelp} kind="lines" value={why} onChange={setWhy} />
      </View>
    </Panel>
  );
}

function OneField({ spec, fact, value, error, onChange }: { spec: FieldSpec; fact: Fact; value: string | boolean; error: string | null; onChange: (value: string | boolean) => void }) {
  const { m } = useLook();
  const label = fieldLabel(m, fact.kind, spec.key);
  const said = String(value);
  if (spec.type === 'boolean') {
    return (
      <View style={{ gap: 6 }}>
        <Words as="note" weight="600">
          {label}
        </Words>
        <Answers
          label={label}
          answers={[
            { id: 'yes', words: m.review.yes },
            { id: 'no', words: m.review.no },
          ]}
          chosen={value ? 'yes' : 'no'}
          onAnswer={(id) => onChange(id === 'yes')}
        />
      </View>
    );
  }
  if (spec.type === 'enum') {
    const none = spec.optional ? [{ id: '', words: m.review.notStated }] : [];
    return <PickField label={label} groups={[none, spec.options!.map((id) => ({ id, words: enumLabel(m, fact.kind, spec.key, id) }))]} chosen={said} none={m.review.notStated} onChoose={onChange} error={error} />;
  }
  if (spec.type === 'date') return <DayField label={label} value={said} onChange={onChange} error={error} />;
  const kind = spec.type === 'longText' ? 'lines' : spec.type === 'number' || spec.type === 'percent' ? 'number' : 'text';
  return <Field label={label} kind={kind} value={said} onChange={onChange} error={error} {...(spec.type === 'currency' ? { help: m.review.currencyHelp } : {})} />;
}

export function LeaveOut({ fact, of, onClose, onDone }: { fact: Fact; of: Facts; onClose: () => void; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = contractPaperWords(locale).leave;
  const [reason, setReason] = useState<ReviewRejectionReason | null>(null);
  const [note, setNote] = useState('');
  const change = contractPaperWords(locale).change;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {of.failed?.id === fact.id ? <NotSaved error={of.failed.error} why={of.elsewhere ? contractPaperWords(locale).elsewhere : undefined} /> : null}
          <Acts>
            <Go
              waiting={of.busy.includes(fact.id)}
              notYet={reason ? null : w.needs}
              onPress={() => {
                if (reason) void of.say([fact], { action: 'reject', reason, ...(note.trim() ? { note: note.trim() } : {}) }).then((done) => done && onDone());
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
        <View style={{ gap: 8 }}>
          <Words as="note" weight="600">
            {w.reason}
          </Words>
          <Choices label={w.reason} choices={REVIEW_REJECTION_REASONS.map((id) => ({ id, words: m.review.rejectReasons[id] }))} chosen={reason} onChoose={setReason} />
        </View>
        <Field label={change.why} help={change.whyHelp} kind="lines" value={note} onChange={setNote} />
      </View>
    </Panel>
  );
}
