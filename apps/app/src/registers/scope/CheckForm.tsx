import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { interpolate, isolateName, scopePageWords } from '@almodeer/i18n';
import { Choices, Field, Go, Panel, useLook } from '../../kit';
import { PickField } from '../../kit/parts/PickField';
import { useSaving } from '../../lib/useSaving';
import { Clause, ClauseSources } from '../clauses';
import { Refused } from '../Refused';
import type { Back, ScopeActs, ScopeDeliverable, ScopeSeen } from './contract';

const OWN = 'own';
/** A check is one test, not a clause: what the server keeps of it. */
const LONGEST = 600;

/** A test for a deliverable, in a person's own words or from the contract's, which its check then carries. */
export function CheckForm({ seen, on, acts, onClose, onDone }: { seen: ScopeSeen; on: ScopeDeliverable | null; acts: Pick<ScopeActs, 'addCheck'>; onClose: () => void; onDone: (words: string, back: Back) => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).add;
  const [forId, setFor] = useState(on?.id ?? null);
  const one = seen.deliverables.find(({ id }) => id === forId) ?? null;
  const given = useMemo(() => [...new Map([...seen.tests, ...seen.way.every].map(({ id, words, at }) => [id, { id, words, at }])).values()], [seen.tests, seen.way.every]);
  const [from, setFrom] = useState(OWN);
  const [words, setWords] = useState('');
  const { busy, error, save } = useSaving();
  const text = words.trim();
  const criteria = !!one && !one.steps.done.criteria;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={criteria && on ? w.criteria : w.check}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go
            wide
            waiting={busy}
            notYet={one && text ? null : w.missing}
            onPress={() =>
              save(async () => {
                const back = await acts.addCheck({ deliverableId: one!.id, words: text, testId: from === OWN ? null : from });
                onDone(interpolate(w.added, { name: isolateName(locale, one!.name) }), back);
              })
            }
          >
            {w.save}
          </Go>
        </>
      }
    >
      <ClauseSources>
        <View style={{ gap: 24 }}>
          <PickField label={w.for} none={w.pick} chosen={forId} onChoose={setFor} groups={[seen.deliverables.filter(({ steps }) => !steps.done.accepted || steps.factId === forId).map(({ id, name }) => ({ id, words: name, record: true }))]} />
          {given.length ? (
            <Choices
              label={w.from}
              chosen={from}
              onChoose={(id) => {
                setFrom(id);
                setWords((given.find((one) => one.id === id)?.words ?? '').slice(0, LONGEST));
              }}
              choices={[{ id: OWN, words: w.own }, ...given.map(({ id, words: says, at }) => ({ id, words: says, note: at ? <Clause at={at} first /> : undefined }))]}
            />
          ) : null}
          <Field label={criteria ? w.words : w.checkWords} kind="lines" help={w.help} value={words} onChange={(typed) => setWords(typed.slice(0, LONGEST))} />
        </View>
      </ClauseSources>
    </Panel>
  );
}
