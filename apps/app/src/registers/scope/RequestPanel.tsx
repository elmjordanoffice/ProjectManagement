import { useState } from 'react';
import { View } from 'react-native';
import { scopePageWords } from '@almodeer/i18n';
import { Answers, Field, Go, Panel, useLook, Words } from '../../kit';
import { DayField } from '../../kit/parts/DayField';
import { PickField } from '../../kit/parts/PickField';
import { parseDay } from '../../lib/dates';
import { useSaving } from '../../lib/useSaving';
import type { ChangeItem } from '../../money/data';
import { Refused } from '../Refused';
import type { Asker, RequestInput } from './contract';

const NOBODY = 'nobody';
/** What the server keeps of a request's words. */
export const LONGEST = 4000;

interface RequestPanelProps {
  /** The request to change; a new one where there is none. */
  request: ChangeItem | null;
  /** What was typed on the page already. */
  words?: string;
  today: string;
  askers: readonly Asker[];
  onSave: (input: RequestInput) => Promise<void>;
  onClose: () => void;
}

/** A request with everything that is kept of it: its words, the day it came, and who asked. */
export function RequestPanel({ request, words: typed = '', today, askers, onSave, onClose }: RequestPanelProps) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).ask;
  const c = m.money.changes;
  const [words, setWords] = useState(request?.request ?? typed);
  const [on, setOn] = useState(request?.receivedOn ?? today);
  const [origin, setOrigin] = useState<RequestInput['origin']>(request?.origin ?? 'client');
  const [from, setFrom] = useState(request?.from?.id ?? NOBODY);
  const { busy, error, save } = useSaving();
  const day = parseDay(on);
  const ok = !!day && day <= today;
  const text = words.trim();
  // Whoever asked stays among them, though the project's people no longer have the name.
  const people = request?.from && !askers.some(({ id }) => id === request.from!.id) ? [{ ...request.from, party: null }, ...askers] : askers;
  const parties = [...new Set(people.map(({ party }) => party))];
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={request ? w.words : origin === 'client' ? w.title : w.ours}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} notYet={!text ? w.missing : ok ? null : w.dayMissing} onPress={() => save(() => onSave({ words: text, receivedOn: day!, origin, fromPersonId: from === NOBODY ? null : from }))}>
            {request ? w.wordsSave : w.record}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        {request ? null : (
          <View>
            <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
              {w.who}
            </Words>
            <Answers
              label={w.who}
              answers={[
                { id: 'client', words: c.origins.client },
                { id: 'our_side', words: c.origins.our_side },
              ]}
              chosen={origin}
              onAnswer={setOrigin}
            />
          </View>
        )}
        <Field label={c.columns.request} kind="lines" placeholder={w.placeholder} value={words} onChange={(next) => setWords(next.slice(0, LONGEST))} />
        <DayField label={w.day} value={on} onChange={setOn} />
        <PickField
          label={w.person}
          chosen={from}
          onChoose={setFrom}
          groups={[[{ id: NOBODY, words: w.nobody }], ...parties.map((party) => people.filter((one) => one.party === party).map(({ id, name }) => ({ id, words: name, record: true })))]}
        />
      </View>
    </Panel>
  );
}
