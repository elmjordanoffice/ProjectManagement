import { useState } from 'react';
import { scopePageWords } from '@almodeer/i18n';
import { Go, Panel, useLook } from '../../kit';
import { DayField } from '../../kit/parts/DayField';
import { parseDay } from '../../lib/dates';
import { useSaving } from '../../lib/useSaving';
import { Refused } from '../Refused';

interface DayPanelProps {
  title: string;
  /** The request the day is for. */
  about: string;
  action: string;
  /** The first day it can be, and the last. */
  from: string;
  to?: string;
  onSave: (day: string) => Promise<void>;
  onClose: () => void;
}

/** One day given by a person, where no clause gives it. */
export function DayPanel({ title, about, action, from, to, onSave, onClose }: DayPanelProps) {
  const { locale } = useLook();
  const w = scopePageWords(locale).change;
  const [on, setOn] = useState('');
  const { busy, error, save } = useSaving();
  const day = parseDay(on);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      about={about}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} notYet={day && day >= from && (!to || day <= to) ? null : w.dayMissing} onPress={() => save(() => onSave(day!))}>
            {action}
          </Go>
        </>
      }
    >
      <DayField label={title} value={on} onChange={setOn} />
    </Panel>
  );
}
