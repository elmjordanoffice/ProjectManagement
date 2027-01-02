/**
 * Scope and quality, its deliverables (docs/ui/pages/roles.md section 18): how many can't be accepted yet, the tests the
 * contract already gives, then each deliverable with how it will be accepted, its milestone and the share of the fee that
 * falls due with it. For the managers.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { byHandWords, contractPageWords, handedOverSaid, scopeCount, scopeHeadline, scopePageWords } from '@almodeer/i18n';
import { BeginTile, Done, FootLinks, Go, Second, Tile, useLanding, useLook, Words } from '../../kit';
import type { FindClause } from '../../contract/byHand/useClause';
import type { ContractStage } from '../../contract/reading';
import { useSaving } from '../../lib/useSaving';
import { PAGE_HREF } from '../../shell/navOrder';
import { Refused } from '../Refused';
import { Told } from '../Told';
import { Board } from './Board';
import type { ScopeActs, ScopeSeen } from './contract';
import { Offers, type Used } from './Offer';
import { ScopeFrame, type ScopeViews } from './ScopeFrame';
import { usePanels, type ScopeOpen } from './usePanels';
import { Way } from './Way';

export interface ScopeViewProps {
  seen: ScopeSeen;
  acts: ScopeActs;
  views: ScopeViews;
  /** Where the full table is. */
  tableHref: string;
  /** How far the contract is, asked only while no deliverable is listed. */
  contract?: ContractStage | null;
  /** This copy has no Deputy to read the contract with. */
  alone?: boolean;
  /** Finds a clause for what is added by hand; null where no paper here has words to find it in. */
  find?: FindClause;
  opens?: ScopeOpen;
}

export function ScopeView({ seen, acts, views, tableHref, contract = null, alone = false, find = null, opens }: ScopeViewProps) {
  const { locale } = useLook();
  const { today, deliverables, lacking, excused, accepted, found, handed, notBegun } = seen;
  const { open, said, panels } = usePanels(seen, acts, find, opens);
  const w = scopePageWords(locale);
  const [used, setUsed] = useState<readonly Used[]>([]);
  const tests = seen.readOnly ? [] : seen.tests.filter(({ id }) => !used.some(({ test }) => test.id === id));
  const drafts = seen.readOnly ? [] : seen.drafts;
  const told = said ? <Told>{said}</Told> : null;
  return (
    <>
      <ScopeFrame views={views} says={scopeHeadline({ locale, today }, { total: deliverables.length, lacking, excused, accepted, found, handed: handed.length })}>
        {deliverables.length ? (
          <>
            <Offers tests={tests} used={used} drafts={drafts} acts={acts} onUsed={setUsed} onDrafts={() => open({ is: 'drafts' })} />
            {told}
            <Tile size="full">
              <Suggested seen={seen} acts={acts} quiet={tests.length > 0 || drafts.length > 0} />
              {notBegun ? (
                <Words as="note" tone="mute" balance style={{ marginBottom: 14 }}>
                  {w.notBegun}
                </Words>
              ) : null}
              <Board seen={seen} onOpen={({ id }) => open({ is: 'one', id })} onWrite={({ id }) => open({ is: 'add', id })} onLink={({ id }) => open({ is: 'link', id })} onWork={acts.openWork} />
            </Tile>
            <Tile size="full" name={w.way.title}>
              <View style={{ marginTop: 10 }}>
                <Way way={seen.way} />
              </View>
            </Tile>
            <FootLinks
              ways={[
                ...(seen.readOnly
                  ? []
                  : [
                      { words: byHandWords(locale).titles.deliverable, onPress: () => open({ is: 'new' }) },
                      { words: w.add.check, onPress: () => open({ is: 'add', id: null }) },
                      ...(lacking ? [{ words: w.excuse.action, onPress: () => open({ is: 'excuse' }) }] : []),
                    ]),
                { words: w.table.full, href: tableHref },
                { words: w.table.export, onPress: () => open({ is: 'export' }) },
              ]}
            />
          </>
        ) : (
          <>
            <Begin found={found} handed={handedOverSaid({ locale, today }, handed)} contract={contract} alone={alone} readOnly={seen.readOnly} onAdd={() => open({ is: 'new' })} />
            {told}
          </>
        )}
      </ScopeFrame>
      {panels}
    </>
  );
}

/** Over the list: what its milestones that are only suggested come from, and linking them in one press. */
function Suggested({ seen, acts, quiet }: { seen: ScopeSeen; acts: Pick<ScopeActs, 'linkSuggested'>; quiet: boolean }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).link;
  const { busy, error, save } = useSaving();
  const land = useLanding();
  const [linked, setLinked] = useState<{ words: string; undo: () => void } | null>(null);
  const loose = seen.readOnly ? [] : seen.deliverables.filter(({ work }) => work && !work.linked);
  if (!loose.length && !linked) return null;
  const Link = quiet ? Second : Go;
  const key = 'scope-linked';
  const link = () =>
    save(async () => {
      const back = await acts.linkSuggested(loose);
      setLinked({
        words: scopeCount(locale, w.linked, loose.length),
        undo: () =>
          save(async () => {
            await back();
            setLinked(null);
          }),
      });
      land(key);
    });
  return (
    <View style={{ gap: 10, marginBottom: 18 }}>
      {linked ? (
        <Done {...linked} landing={key} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 10 }}>
          <Words weight="600" balance style={{ flexShrink: 1 }}>
            {loose.length > 1 && loose.length === seen.deliverables.length ? w.suggestedAll : scopeCount(locale, w.suggested, loose.length)}
          </Words>
          <Link waiting={busy} onPress={link}>
            {scopeCount(locale, w.all, loose.length)}
          </Link>
        </View>
      )}
      {error ? <Refused error={error} /> : null}
    </View>
  );
}

/** Where what was read from the contract is confirmed. */
const REVIEW = `${PAGE_HREF.documents}/review`;

/** No deliverable yet: what was delivered all the same, whether the contract isn't here, isn't read or gave none, and the way to what comes next. One can always be written down, and with nobody to read the contract that is what comes next. */
function Begin({ found, handed, contract, alone, readOnly, onAdd }: { found: number; handed: string | null; contract: ContractStage | null; alone: boolean; readOnly: boolean; onAdd: () => void }) {
  const { locale } = useLook();
  const { empty: w } = scopePageWords(locale);
  const missing = contract === 'none';
  const says = found
    ? w.found
    : readOnly
      ? w.archived
      : alone
        ? w.alone
        : contract === 'none' || contract === 'unread' || contract === 'reading' || contract === 'failed'
          ? w[contract]
          : w.read;
  const add = byHandWords(locale).titles.deliverable;
  const [words, href] = found ? [w.foundGo, REVIEW] : missing ? [contractPageWords(locale).add, `${PAGE_HREF.documents}?add=contract`] : [w.noneGo, PAGE_HREF.contract];
  return (
    <BeginTile words={handed ? `${handed} ${says}` : says}>
      {!found && readOnly ? null : alone && !found ? (
        <Go arrow onPress={onAdd}>
          {add}
        </Go>
      ) : (
        <>
          <Go arrow href={href}>
            {words}
          </Go>
          {readOnly ? null : <Second onPress={onAdd}>{add}</Second>}
        </>
      )}
    </BeginTile>
  );
}
