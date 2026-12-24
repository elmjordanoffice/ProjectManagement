import type { ReactNode } from 'react';
import { View } from 'react-native';
import { offerDone, offerSaid, offerTitle, pluralise, scopeCount, scopePageWords } from '@almodeer/i18n';
import { Act, Acts, Done, Go, Second, useLanding, useLook, useTell, Words } from '../../kit';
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

/** The contract's own tests, each offered to what it is about: read here, used with one press. Then the checks somebody drafted. */
export function Offers({ tests, used, drafts, acts, onUsed, onDrafts }: OffersProps) {
  return (
    <View style={{ gap: 26 }}>
      {used.map(({ test, undo }) => (
        <Offer
          key={test.id}
          test={test}
          onUndo={async () => {
            await undo();
            onUsed(used.filter((one) => one.test.id !== test.id));
          }}
        />
      ))}
      {tests.map((test, i) => (
        <Offer key={test.id} test={test} first={i === 0} onUse={async () => onUsed([...used, { test, undo: await acts.useTest(test) }])} />
      ))}
      {drafts.length ? <Drafts count={drafts.length} first={!tests.length} onRead={onDrafts} onAll={() => acts.confirmDrafts(drafts)} /> : null}
    </View>
  );
}

function Offer({ test, first = false, onUse, onUndo }: { test: ContractTest; first?: boolean; onUse?: () => Promise<void>; onUndo?: () => Promise<void> }) {
  const { locale, layout } = useLook();
  const w = scopePageWords(locale).offer;
  const { busy, error, save } = useSaving();
  const land = useLanding();
  const names = test.for.map(({ name }) => name);
  const Button = first ? Go : Second;
  const key = `offer-${test.id}`;
  return (
    <Asks
      name={
        <>
          {offerTitle(locale, names, !!onUndo)}
          <Clause at={test.at} />
        </>
      }
      quote={test.at ? <Contracted at={test.at} /> : <Words>{test.words}</Words>}
      error={error}
    >
      {onUndo ? (
        <Done words={offerDone(locale, names)} undo={() => save(onUndo)} landing={key} />
      ) : (
        <Button
          wide={layout === 'phone'}
          waiting={busy}
          said={offerSaid(locale, names)}
          onPress={() =>
            save(async () => {
              await onUse?.();
              land(key);
            })
          }
        >
          {scopeCount(locale, w.use, names.length)}
        </Button>
      )}
    </Asks>
  );
}

function Drafts({ count, first, onRead, onAll }: { count: number; first: boolean; onRead: () => void; onAll: () => Promise<void> }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).drafts;
  const { busy, error, save } = useSaving();
  const tell = useTell();
  const Button = first ? Go : Second;
  return (
    <Asks name={pluralise(locale, w.title, count)} error={error}>
      <Acts>
        <Button onPress={onRead}>{pluralise(locale, w.read, count)}</Button>
        <Act waiting={busy} onPress={() => save(async () => (await onAll(), tell(pluralise(locale, w.confirmed, count))))}>
          {pluralise(locale, w.all, count)}
        </Act>
      </Acts>
    </Asks>
  );
}

/** Something asked at the top of the list: what it is, and its press at the end of it, or under it where there is no room. */
function Asks({ name, quote, error, children }: { name: ReactNode; quote?: ReactNode; error?: unknown; children: ReactNode }) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View style={phone ? { gap: 14 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 32, rowGap: 12 }}>
      <View style={phone ? { gap: 6 } : { flexGrow: 1, flexShrink: 1, flexBasis: 480, maxWidth: 680, gap: 6 }}>
        <Words as="name" heading={2}>
          {name}
        </Words>
        {quote}
      </View>
      <View style={{ gap: 8, flexShrink: 1 }}>
        {children}
        {error ? <Refused error={error} /> : null}
      </View>
    </View>
  );
}
