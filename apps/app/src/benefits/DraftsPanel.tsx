import { useState } from 'react';
import { View } from 'react-native';
import { benefitName, benefitPageWords, interpolate, pluralise } from '@almodeer/i18n';
import { Act, Acts, Go, Panel, Rows, Second, useLook, useTell, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import type { Entry } from '../registers/data';
import type { BenefitsActs } from './contract';
import { NotDone } from './NotDone';

export interface DraftsPanelProps {
  drafts: readonly Entry[];
  /** The one to read, where someone followed a link to it. */
  only?: string | null;
  acts: Pick<BenefitsActs, 'confirm' | 'setAside'>;
  onChange: (draft: Entry) => void;
  onClose: () => void;
  onDone: (words: string) => void;
}

/** The benefits that were drafted, each confirmed, put in other words or set aside. Until one is confirmed it is in no list and no report. */
export function DraftsPanel({ drafts: all, only = null, acts, onChange, onClose, onDone }: DraftsPanelProps) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).drafts;
  const { busy, error, save } = useSaving();
  const tell = useTell();
  const [alone, setAlone] = useState(only !== null && all.some(({ id }) => id === only));
  const drafts = alone ? all.filter(({ id }) => id === only) : all;
  const title = pluralise(locale, w.title, drafts.length);
  const confirm = (some: readonly Entry[]) => () =>
    save(async () => {
      await acts.confirm(some);
      const said = pluralise(locale, w.confirmed, some.length);
      if (some.length === drafts.length) onDone(said);
      else tell(said);
    });
  const aside = (draft: Entry) => () =>
    save(async () => {
      await acts.setAside(draft, null);
      if (drafts.length === 1) onDone(w.asideDone);
      else tell(w.asideDone);
    });
  if (!drafts.length) return null;
  return (
    <Panel
      open
      onClose={onClose}
      title={title}
      foot={
        <>
          {error ? <NotDone error={error} /> : null}
          <Go wide waiting={busy} onPress={confirm(drafts)}>
            {pluralise(locale, w.all, drafts.length)}
          </Go>
        </>
      }
    >
      <Rows label={title}>
        {drafts.map((draft) => (
          <View key={draft.id} style={{ paddingVertical: 14, gap: 8 }}>
            <Draft draft={draft} />
            <Acts>
              {drafts.length > 1 ? (
                <Second waiting={busy} onPress={confirm([draft])}>
                  {pluralise(locale, w.all, 1)}
                </Second>
              ) : null}
              <Act small onPress={() => onChange(draft)}>
                {w.correct}
              </Act>
              <Act small waiting={busy} onPress={aside(draft)}>
                {w.setAside}
              </Act>
            </Acts>
          </View>
        ))}
      </Rows>
      {alone && all.length > 1 ? (
        <Act small onPress={() => setAlone(false)}>
          {pluralise(locale, w.title, all.length)}
        </Act>
      ) : null}
    </Panel>
  );
}

/** A drafted benefit in its own words: what gets better, how it is measured, its target, and why it is here. */
function Draft({ draft: { title, description, fields, origin, why } }: { draft: Entry }) {
  const { locale } = useLook();
  const { drafts: w, written } = benefitPageWords(locale);
  const field = (key: string) => {
    const value = (fields as Record<string, unknown>)[key];
    return typeof value === 'string' && value.trim() ? benefitName(value) : null;
  };
  const facts = [
    [written.measure, field('measure')],
    [written.starting, field('startingValue')],
    [written.target, field('target')],
  ] as const;
  return (
    <View style={{ gap: 4 }}>
      <Words weight="600" record="whole">
        {benefitName(title)}
      </Words>
      {description ? <Words record="whole">{description}</Words> : null}
      {facts.map(([name, words]) =>
        words ? (
          <Words key={name} as="note" tone="mute" record="whole">
            {`${name}: ${words}`}
          </Words>
        ) : null,
      )}
      <Words as="note" tone="mute" record="whole">
        {[origin === 'deputy' ? w.from.deputy : origin === 'contract' ? w.from.code : w.from.person, why ? interpolate(w.why, { why }) : null].filter(Boolean).join(' · ')}
      </Words>
    </View>
  );
}
