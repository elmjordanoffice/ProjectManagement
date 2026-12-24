import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { clauseLabel, interpolate, pluralise, scopePageWords } from '@almodeer/i18n';
import { Act, Acts, Heading, Unfolds, useLook, Words } from '../../../kit';
import type { ChangePage } from '../../../money/data';
import { PAGE_HREF } from '../../../shell/navOrder';
import { citedAt } from '../../clauseAt';
import { Clause } from '../../clauses';
import type { ScopeEdge } from '../compose';
import { Contracted } from '../Contracted';
import { Said } from './Said';

/** How many clauses of what is in the scope stand here before the rest are asked for. */
const SHOWN = 3;

/** What the contract says of its scope, word for word, to hold a request against: what is outside first, then what is in it, and the paper that is named and missing. */
export function ContractSays({ page: { scope, scopePlanChanges }, missing, asks }: { page: ChangePage; missing: ScopeEdge['missing']; asks: boolean }) {
  const { locale } = useLook();
  const words = scopePageWords(locale);
  const w = words.change;
  const [whole, setWhole] = useState(false);
  const [outside, inside] = (['excluded', 'included'] as const).map((boundary) => scope.filter((one) => one.boundary === boundary)) as [ChangePage['scope'], ChangePage['scope']];
  const more = inside.length - SHOWN;
  return (
    <View style={{ gap: 28 }}>
      {outside.length ? <Side name={w.excluded} of={outside} /> : null}
      {inside.length ? (
        <View style={{ gap: 14 }}>
          <View id="in-scope">
            <Side name={w.included} of={inside.slice(0, SHOWN)}>
              <Unfolds open={whole} style={{ gap: 14 }}>
                <Statements of={inside.slice(SHOWN)} />
              </Unfolds>
            </Side>
          </View>
          {more > 0 ? (
            <Act small opens={{ id: 'in-scope', open: whole }} onPress={() => setWhole(!whole)}>
              {whole ? w.fewer : pluralise(locale, w.more, more)}
            </Act>
          ) : null}
        </View>
      ) : null}
      {scope.length ? null : (
        <View>
          <Heading size="name">{w.contract}</Heading>
          <Words tone="mute" style={{ marginTop: 10 }}>
            {words.outside.none}
          </Words>
          <Act small href={PAGE_HREF.contract}>
            {words.outside.noneGo}
          </Act>
        </View>
      )}
      {missing && asks ? (
        <View style={{ gap: 4 }}>
          <Words as="note" tone="mute">
            {interpolate(words.outside.missingAsked, { name: clauseLabel(locale, missing) })}
          </Words>
          <Acts>
            <Act small href={PAGE_HREF.documents}>
              {interpolate(words.weigh.add, { name: clauseLabel(locale, missing) })}
            </Act>
          </Acts>
        </View>
      ) : null}
      {scopePlanChanges ? (
        <View>
          <Heading size="name">{w.plan}</Heading>
          <Said tone="mute" style={{ marginTop: 10 }}>
            {scopePlanChanges}
          </Said>
        </View>
      ) : null}
    </View>
  );
}

function Side({ name, of, children }: { name: string; of: ChangePage['scope']; children?: ReactNode }) {
  return (
    <View>
      <Heading size="name">{name}</Heading>
      <View style={{ marginTop: 10, gap: 14 }}>
        <Statements of={of} />
        {children}
      </View>
    </View>
  );
}

/** Each in the contract's own words, with the clause it stands in. */
function Statements({ of }: { of: ChangePage['scope'] }) {
  return (
    <>
      {of.map(({ id, statement, quotes }) => (
        <View key={id} style={{ gap: 6 }}>
          {quotes.length ? (
            quotes.map((cite) => (
              <View key={cite.citationId} style={{ gap: 4 }}>
                <Contracted at={citedAt(cite)} />
                <Words as="note">
                  <Clause at={citedAt(cite)} first />
                </Words>
              </View>
            ))
          ) : (
            <Said>{statement}</Said>
          )}
        </View>
      ))}
    </>
  );
}
