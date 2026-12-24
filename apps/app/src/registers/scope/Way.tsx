import { View } from 'react-native';
import { interpolate, scopePageWords, scopeWithin } from '@almodeer/i18n';
import { Heading, useLook, Words } from '../../kit';
import { Clause } from '../clauses';
import type { ScopeWay } from './compose';
import { Contracted } from './Contracted';
import { Steps } from './Steps';

/** How a delivery is accepted, as this contract has it: how long the client has to answer, and what no answer means. */
export function Way({ way }: { way: ScopeWay }) {
  const { locale, layout } = useLook();
  const w = scopePageWords(locale).way;
  const { within, at, written, silence, every } = way;
  return (
    <View>
      <Heading>{w.title}</Heading>
      <View style={{ marginTop: 20 }}>
        <Steps
          label={w.title}
          of={[
            { name: w.deliver, note: w.delivered },
            within ? { name: interpolate(w.answerWithin, { days: scopeWithin(locale, within) }), note: at ? <Clause at={at} first /> : null } : { name: w.answer, note: w.noDays },
            { name: w.end, note: written ? w.written : w.delivered },
          ]}
        />
      </View>
      {silence || every.length ? (
        <View style={{ marginTop: layout === 'phone' ? 20 : 26, gap: 14, maxWidth: 680 }}>
          {silence ? (
            <Words>
              {w.silence}
              <Clause at={silence} />
            </Words>
          ) : null}
          {every.map(({ id, words, at: place }) => (
            <View key={id} style={{ gap: 4 }}>
              {place ? <Contracted at={place} /> : <Words>{words}</Words>}
              <Words as="note">
                <Clause at={place} first />
              </Words>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
