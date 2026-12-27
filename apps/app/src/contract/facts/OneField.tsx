import { View } from 'react-native';
import type { ContractItemKind } from '@almodeer/domain';
import { Answers, DayField, Field, PickField, useLook, Words } from '../../kit';
import { enumLabel, fieldLabel, type FieldSpec } from '../../screens/reading/fields';

/** One field of a fact, by what it holds: words, a day, a sum, one of a few, or yes and no. `pick` is what one of a few says before an answer that it needs is chosen. */
export function OneField({ kind, spec, value, pick, error, onChange }: { kind: ContractItemKind; spec: FieldSpec; value: string | boolean; pick?: string; error: string | null; onChange: (value: string | boolean) => void }) {
  const { m } = useLook();
  const label = fieldLabel(m, kind, spec.key);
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
    return <PickField label={label} groups={[none, spec.options!.map((id) => ({ id, words: enumLabel(m, kind, spec.key, id) }))]} chosen={said} none={spec.optional ? m.review.notStated : (pick ?? m.review.notStated)} onChoose={onChange} error={error} />;
  }
  if (spec.type === 'date') return <DayField label={label} value={said} onChange={onChange} error={error} />;
  const holds = spec.type === 'longText' ? 'lines' : spec.type === 'number' || spec.type === 'percent' ? 'number' : 'text';
  return <Field label={label} kind={holds} value={said} onChange={onChange} error={error} {...(spec.type === 'currency' ? { help: m.review.currencyHelp } : {})} />;
}
