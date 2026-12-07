import { useState } from 'react';
import { formatDate } from '@almodeer/i18n';
import { parseDay } from '../lib/dates';
import { useTheme } from '../theme/ThemeProvider';
import { TextField } from './TextField';

/** The day typed in a date field as words, "Wednesday 24 March 2027", so the person sees what code read before saving. */
export function dayInWords(locale: 'en' | 'ar', iso: string): string {
  return formatDate(locale, `${iso}T00:00:00Z`, 'full');
}

/**
 * A date typed as text and read by code: "2027-03-24", "24/3/2027" or "24 March 2027", with Western
 * or Arabic-Indic digits. Until a day is read, the help under the field gives an example of what it
 * reads, so nobody learns the format from an error, and a screen reader hears it with the label.
 * What was read is then echoed back in words in its place; text that is not one calendar day says so
 * once the person leaves the field. There is no native picker, so the field behaves the same on
 * every device.
 */
export function DateField({
  label,
  value,
  onChangeText,
  help,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  help?: string;
  /** A refusal from outside the field, such as a date the server will not take. */
  error?: string | null;
}) {
  const t = useTheme();
  const [left, setLeft] = useState(false);
  const day = value.trim() ? parseDay(value) : null;
  const unreadable = left && value.trim() !== '' && day === null;
  const echo = day ? dayInWords(t.locale, day) : null;
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={(text) => {
        setLeft(false);
        onChangeText(text);
      }}
      onBlur={() => setLeft(true)}
      autoCapitalize="none"
      autoCorrect={false}
      help={[echo ?? t.m.common.dateHint, help].filter(Boolean).join(' · ')}
      error={error ?? (unreadable ? t.m.dates.rule.errors.anchorDate : null)}
    />
  );
}
