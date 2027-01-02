/** The days a person says: when it went and who reads it, when the invoice came, when it was paid. None is ever taken for today unsaid. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, isoOfDay } from '@almodeer/charts';
import { interpolate, outgoingPageWords, slipDay } from '@almodeer/i18n';
import { Acts, Choices, DayField, Go, NotSaved, Panel, useLook, Words } from '../../kit';
import { Ticks } from '../../documents/FileFields';
import { enteredDay } from '../../lib/dates';
import type { Shared } from './useOutgoingPage';

/** The days it can have been, the latest first, before a date has to be typed. */
const OFFERED = 4;
const OTHER = 'other';

interface Within {
  today: string;
  /** The first day it can have been, where there is one. */
  from: string | null;
}

interface DayAsked {
  /** The day that holds, or nothing until there is one. */
  day: string | null;
  field: ReactNode;
}

/** One of the last few days, or another that is typed. Nothing is chosen until the person chooses it. */
export function useDay({ today, from }: Within, { label, first, early, chosen: before }: { label: string; first?: string; early: string; chosen: string | null }): DayAsked {
  const { locale, m } = useLook();
  const w = outgoingPageWords(locale).day;
  const since = from === null ? OFFERED : Math.max(0, dayNumber(today) - dayNumber(from));
  const days = Array.from({ length: Math.min(since + 1, OFFERED) }, (_, i) => isoOfDay(dayNumber(today) - i));
  const more = since + 1 > OFFERED;
  const [chosen, setChosen] = useState<string | null>(before === null || days.includes(before) ? before : OTHER);
  const [typed, setTyped] = useState(before !== null && !days.includes(before) ? before : '');
  const read = enteredDay(typed, { today, from });
  const problem = chosen !== OTHER || read.ok || read.problem === 'missing' || read.problem === 'unreadable' ? null : read.problem === 'future' ? m.contractErrors.dateInFuture : early;
  const on = (day: string, i: number) => (i === 0 ? w.today : i === 1 ? w.yesterday : slipDay({ locale, today }, day));
  return {
    day: chosen === OTHER ? (read.ok ? read.day : null) : chosen,
    field: (
      <View style={{ gap: 16 }}>
        <Choices
          label={label}
          choices={[...days.map((day, i) => ({ id: day, words: on(day, i), ...(i < 2 || (first && day === from) ? { note: [i < 2 ? slipDay({ locale, today }, day) : null, first && day === from ? first : null].filter(Boolean).join(locale === 'ar' ? '، ' : ', ') } : {}) })), ...(more ? [{ id: OTHER, words: w.other }] : [])]}
          chosen={chosen}
          onChoose={setChosen}
        />
        {chosen === OTHER ? <DayField label={w.other} value={typed} onChange={setTyped} error={problem} /> : null}
      </View>
    ),
  };
}

/** One question, and the day that answers it. */
export function DayPanel({ title, about, within, early, was = null, saving, error, why, onSave, onClose }: { title: string; /** The paper's name. */ about: string; within: Within; early: string; /** The day that was recorded, where it is corrected. */ was?: string | null; saving: boolean; error: unknown; why: string | undefined; onSave: (day: string) => void; onClose: () => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).day;
  const { day, field } = useDay(within, { label: title, early, chosen: was });
  return (
    <Panel
      open
      onClose={onClose}
      title={title}
      about={about}
      foot={
        <>
          <Acts>
            <Go waiting={saving} notYet={day ? null : w.choose} onPress={() => day && onSave(day)}>
              {w.save}
            </Go>
          </Acts>
          {error ? <NotSaved error={error} why={why} /> : null}
        </>
      }
    >
      {field}
    </Panel>
  );
}

export interface HowSent {
  on: string;
  share: Shared[];
}

const ROLES = ['sponsor', 'team', 'observer'] as const satisfies readonly Shared[];

/** The day it went, where that wasn't today, and who else reads it here. On the day of approval the day is a fact, not a question. */
export function SentPanel({ within, how, onKeep, onClose }: { within: Within & { from: string }; how: HowSent; onKeep: (how: HowSent) => void; onClose: () => void }) {
  const { locale, m } = useLook();
  const words = outgoingPageWords(locale);
  const w = words.how;
  const date = (day: string) => slipDay({ locale, today: within.today }, day);
  const { day, field } = useDay(within, { label: w.on, first: w.first, early: interpolate(w.early, { date: date(within.from) }), chosen: how.on });
  const [share, setShare] = useState<Shared[]>(how.share);
  const flip = (role: string) => setShare((was) => ROLES.filter((r) => (r === role ? !was.includes(r) : was.includes(r))));
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      foot={
        <Acts>
          <Go notYet={day ? null : words.day.choose} onPress={() => day && onKeep({ on: day, share })}>
            {w.keep}
          </Go>
        </Acts>
      }
    >
      <View style={{ gap: 28 }}>
        <View>
          <Words as="note" weight="600" heading={3} style={{ marginBottom: 8 }}>
            {w.on}
          </Words>
          {within.from === within.today ? (
            <>
              <Words weight="600">{interpolate(w.today, { date: date(within.today) })}</Words>
              <Words as="note" tone="mute">
                {w.approvedToday}
              </Words>
            </>
          ) : (
            field
          )}
        </View>
        <View>
          <Words as="note" weight="600" heading={3}>
            {w.readers}
          </Words>
          <Words as="note" tone="mute" style={{ marginBottom: 6 }}>
            {w.readersNote}
          </Words>
          <Ticks label={w.readers} of={ROLES.map((id) => ({ id, words: m.outgoing.shareRoles[id], on: share.includes(id) }))} onFlip={flip} />
        </View>
      </View>
    </Panel>
  );
}
