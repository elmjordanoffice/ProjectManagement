import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { quotesMatched, scopePageWords } from '@almodeer/i18n';
import { Act, Quote, Unfolds, useLook, useTell, Words } from '../../../kit';
import { useSaving } from '../../../lib/useSaving';
import type { ChangePage } from '../../../money/data';
import { DeputyStone } from '../../../ui/DeputyStone';
import { citedAt, clauseSource, quotedAt } from '../../clauseAt';
import { Refused } from '../../Refused';
import { Said } from './Said';

/** Why it reads the request so. */
const WHY = 'why-so';

type Cited = NonNullable<ChangePage['reading']>['relied'];

interface ReadingProps {
  page: ChangePage;
  readOnly: boolean;
  /** While the request waits for its answer, which is to be seen with it: the clauses are one press away, and on a phone the reason too. */
  folds: boolean;
  onAsk: () => Promise<void>;
}

/** What Deputy makes of a request, with the clauses it relies on in their own words; or that it is reading, couldn't, or isn't here. It only advises: the answer is a person's. */
export function Reading({ page: { reading, deputy, decisions, currentDecisionId }, readOnly, folds, onAsk }: ReadingProps) {
  const { locale, m, letters, layout } = useLook();
  const w = scopePageWords(locale).change;
  const c = m.money.changes;
  const { busy, error, save } = useSaving();
  const { available, read, running, failed } = deputy;
  const tell = useTell();
  const was = useRef(running);
  const [why, setWhy] = useState(false);
  const whole = !folds || !reading || why;
  const line = folds && layout === 'phone';
  const said = reading ? c.deputyReading[reading.reading] : failed ? c.deputyFailed : null;
  // It comes a while after it was asked for, when the keyboard is elsewhere.
  useEffect(() => {
    if (was.current && !running && said) tell(said);
    was.current = running;
  }, [running, said, tell]);
  const open = !readOnly && decisions.find(({ id }) => id === currentDecisionId)?.status === 'open';
  if (!reading && !open) return null;
  const stands = running ? c.deputyChecking : !available ? c.deputyOff : failed ? c.deputyFailed : !read ? m.money.errors.noReading : null;
  const fold = (
    <Act small opens={{ id: WHY, open: why }} onPress={() => setWhy(!why)}>
      {why ? m.feel.showLess : line ? w.readWhy : w.readClauses}
    </Act>
  );
  return (
    <View style={{ gap: 12 }} aria-busy={running}>
      {reading ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
            <View style={{ flexDirection: 'row', flexShrink: 1, gap: line ? 8 : 10 }}>
              <View style={{ flexShrink: 0, height: letters('name').lineHeight, justifyContent: 'center' }}>
                <DeputyStone size={line ? 18 : 22} />
              </View>
              <Words as="name" heading={2} style={{ flexShrink: 1 }}>
                {c.deputyReading[reading.reading]}
              </Words>
            </View>
            {line ? fold : null}
          </View>
          {line ? null : <Said>{reading.reason}</Said>}
          {folds && !line ? fold : null}
          <Unfolds open={whole} id={WHY} style={{ gap: 12 }}>
            {line ? <Said>{reading.reason}</Said> : null}
            <Clauses name={w.relies} of={reading.relied} />
            <Clauses name={w.agreed} of={reading.procedure} />
            <Words as="note" tone="mute">
              {[quotesMatched(locale, reading.kept, reading.dropped), reading.handWritten ? m.money.decisions.handWritten : null].filter(Boolean).join(' · ')}
            </Words>
          </Unfolds>
        </>
      ) : null}
      {(whole || running) && open && stands ? (
        <Words as="note" tone="mute">
          {stands}
        </Words>
      ) : null}
      {whole && open && available && read && !running ? (
        <Act small waiting={busy} onPress={() => save(onAsk)}>
          {reading ? w.askAgain : c.askDeputy}
        </Act>
      ) : null}
      {error ? <Refused error={error} /> : null}
    </View>
  );
}

function Clauses({ name, of }: { name: string; of: Cited }) {
  const { locale } = useLook();
  if (!of.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Words as="note" weight="600">
        {name}
      </Words>
      {of.map((cite) => (
        <Quote key={cite.citationId} of={quotedAt(citedAt(cite))} source={clauseSource(locale, citedAt(cite)) ?? undefined} />
      ))}
    </View>
  );
}
