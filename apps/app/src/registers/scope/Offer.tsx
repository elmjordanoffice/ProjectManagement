import type { ReactNode } from 'react';
import { View } from 'react-native';
import { offerDone, offerSaid, offerTitle, pluralise, scopeCount, scopePageWords } from '@almodeer/i18n';
import { Go, LeadFoot, LeadLine, Second, Tile, useLanding, useLook, useTell, Words, type LeadFootProps } from '../../kit';
import { useSaving } from '../../lib/useSaving';
import { Clause } from '../clauses';
import { Refused } from '../Refused';
import type { ContractTest, ScopeActs, ScopeSeen } from './contract';
import { Contracted } from './Contracted';

/** A test that was used stays where it was, with its way back, until the page is left. */
export interface Used {
  test: ContractTest;
  undo: () => Promise<unknown>;
}

interface OffersProps {
  tests: readonly ContractTest[];
  used: readonly Used[];
  drafts: ScopeSeen['drafts'];
  acts: Pick<ScopeActs, 'useTest' | 'confirmDrafts'>;
  onUsed: (used: readonly Used[]) => void;
  onDrafts: () => void;
}

/** The contract's own tests, each offered to what it is about: read here, used with one press. Then the checks somebody drafted. The first of them is the page's dark tile. */
export function Offers({ tests, used, drafts, acts, onUsed, onDrafts }: OffersProps) {
  return (
    <>
      {used.map(({ test, undo }, i) => (
        <Offer
          key={test.id}
          test={test}
          leads={!i}
          onUndo={async () => {
            await undo();
            onUsed(used.filter((one) => one.test.id !== test.id));
          }}
        />
      ))}
      {tests.map((test, i) => (
        <Offer key={test.id} test={test} leads={!used.length && !i} first={!i} onUse={async () => onUsed([...used, { test, undo: await acts.useTest(test) }])} />
      ))}
      {drafts.length ? <Drafts count={drafts.length} leads={!used.length && !tests.length} first={!tests.length} onRead={onDrafts} onAll={() => acts.confirmDrafts(drafts)} /> : null}
    </>
  );
}

/** `leads`: the page's first tile. `first`: the first that is still to be answered. */
interface Place {
  leads: boolean;
  first?: boolean;
}

function Offer({ test, leads, first = false, onUse, onUndo }: Place & { test: ContractTest; onUse?: () => Promise<void>; onUndo?: () => Promise<void> }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).offer;
  const { busy, error, save } = useSaving();
  const land = useLanding();
  const names = test.for.map(({ name }) => name);
  const Button = first ? Go : Second;
  const landing = `offer-${test.id}`;
  return (
    <Asks leads={leads} words={offerTitle(locale, names, !!onUndo)} error={error} done={onUndo ? { words: offerDone(locale, names), undo: () => save(onUndo), landing } : null} quote={test.at ? <Contracted at={test.at} /> : <Words>{test.words}</Words>} source={<Clause at={test.at} first />}>
      {onUndo ? null : (
        <Button
          waiting={busy}
          said={offerSaid(locale, names)}
          onPress={() =>
            save(async () => {
              await onUse?.();
              land(landing);
            })
          }
        >
          {scopeCount(locale, w.use, names.length)}
        </Button>
      )}
    </Asks>
  );
}

function Drafts({ count, leads, first = false, onRead, onAll }: Place & { count: number; onRead: () => void; onAll: () => Promise<void> }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).drafts;
  const { busy, error, save } = useSaving();
  const tell = useTell();
  const Button = first ? Go : Second;
  return (
    <Asks leads={leads} words={pluralise(locale, w.title, count)} error={error}>
      <Button onPress={onRead}>{pluralise(locale, w.read, count)}</Button>
      <Second waiting={busy} onPress={() => save(async () => (await onAll(), tell(pluralise(locale, w.confirmed, count))))}>
        {pluralise(locale, w.all, count)}
      </Second>
    </Asks>
  );
}

/** Something asked before the list: what it is, the contract's own words for it, and its press. */
function Asks({ leads, words, quote, source, done, error, children }: Pick<LeadFootProps, 'done' | 'children'> & { leads: boolean; words: string; quote?: ReactNode; source?: ReactNode; error: unknown }) {
  return (
    <Tile tone={leads ? 'lead' : 'plain'} size="full" name={leads ? undefined : words}>
      {leads ? <LeadLine words={words} /> : null}
      {quote ? (
        <View style={{ marginTop: leads ? 12 : 0, gap: 4, maxWidth: 680 }}>
          {quote}
          <Words as="note">{source}</Words>
        </View>
      ) : null}
      <LeadFoot done={done}>{children}</LeadFoot>
      {error ? <Refused error={error} /> : null}
    </Tile>
  );
}
