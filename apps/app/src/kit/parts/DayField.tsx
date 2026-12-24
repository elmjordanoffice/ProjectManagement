import { useState } from 'react';
import { formatDate } from '@almodeer/i18n';
import { parseDay } from '../../lib/dates';
import { useLook } from '../look';
import type { DayFieldProps } from './contract';
import { Field } from './Fields';

/**
 * A day typed as text and read by code: "2027-03-24", "24/3/2027" or "24 March 2027", with either script's digits. While
 * it is typed the help under it says which day was read, or gives an example, so nobody learns the format from an error;
 * then the field itself holds the day in words. What isn't one calendar day says so once the person has left the field.
 */
export function DayField({ label, beside, value, onChange, help, error }: DayFieldProps) {
  const { locale, m } = useLook();
  const [typed, setTyped] = useState(false);
  const [left, setLeft] = useState(false);
  const day = value.trim() ? parseDay(value) : null;
  return (
    <Field
      label={label}
      beside={beside}
      value={day && !typed ? formatDate(locale, day, 'long') : value}
      onChange={(text) => {
        setTyped(true);
        setLeft(false);
        onChange(text);
      }}
      onLeave={() => {
        setTyped(false);
        setLeft(true);
      }}
      help={[day ? (typed ? formatDate(locale, day, 'full') : null) : m.common.dateHint, help].filter(Boolean).join(' · ')}
      error={error ?? (left && value.trim() && !day ? m.dates.rule.errors.anchorDate : null)}
    />
  );
}
