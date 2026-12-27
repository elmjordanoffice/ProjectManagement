/**
 * Scope and quality, its deliverables (docs/ui/pages/roles.md section 18): how many can't be accepted yet, the tests the
 * contract already gives, then each deliverable with how it will be accepted, its milestone and the share of the fee that
 * falls due with it. For the managers.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { byHandWords, contractPageWords, scopeCount, scopeHeadline, scopePageWords } from '@almodeer/i18n';
import { Act, Acts, Band, Done, Go, Menu, Second, useLanding, useLook, Words } from '../../kit';
import type { FindClause } from '../../contract/byHand/useClause';
import type { ContractStage } from '../../contract/reading';
import { useSaving } from '../../lib/useSaving';
import { PAGE_HREF } from '../../shell/navOrder';
import { Refused } from '../Refused';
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
  const { locale, layout } = useLook();
  const { today, deliverables, lacking, excused, accepted, found, notBegun } = seen;
  const { open, said, panels } = usePanels(seen, acts, find, opens);
  const w = scopePageWords(locale);
  const phone = layout === 'phone';
  const [used, setUsed] = useState<readonly Used[]>([]);
  const tests = seen.readOnly ? [] : seen.tests.filter(({ id }) => !used.some(({ test }) => test.id === id));
  const drafts = seen.readOnly ? [] : seen.drafts;
  const asks = tests.length > 0 || drafts.length > 0;
  const offers = asks || used.length > 0;
  const told = said ? (
    <View key="said" style={{ marginTop: 14 }}>
      {said}
    </View>
  ) : null;
  return (
    <>
      <ScopeFrame
        views={views}
        says={scopeHeadline({ locale, today }, { total: deliverables.length, lacking, excused, accepted, found })}
        top={
          deliverables.length ? (
            <>
              {offers ? (
                <View style={{ marginTop: phone ? 20 : 26 }}>
                  <Offers tests={tests} used={used} drafts={drafts} acts={acts} onUsed={setUsed} onDrafts={() => open({ is: 'drafts' })} />
                </View>
              ) : null}
              {notBegun ? (
                <Words as="note" tone="mute" balance style={{ marginTop: offers && !phone ? 30 : 26 }}>
                  {w.notBegun}
                </Words>
              ) : null}
              <View style={{ marginTop: notBegun ? (phone ? 14 : 18) : phone ? 14 : 32 }}>
                <Board seen={seen} onOpen={({ id }) => open({ is: 'one', id })} onWrite={({ id }) => open({ is: 'add', id })} onLink={({ id }) => open({ is: 'link', id })} onWork={acts.openWork} />
              </View>
              <Under seen={seen} acts={acts} quiet={asks} tableHref={tableHref} open={open} />
              {told}
            </>
          ) : (
            <>
              <Begin found={found} contract={contract} alone={alone} readOnly={seen.readOnly} onAdd={() => open({ is: 'new' })} />
              {told}
            </>
          )
        }
      >
        {deliverables.length ? (
          <Band ground="quiet">
            <Way way={seen.way} />
          </Band>
        ) : null}
      </ScopeFrame>
      {panels}
    </>
  );
}

/** Under the list: linking what the names suggest in one press, and what is done less often. */
function Under({ seen, acts, quiet, tableHref, open }: { seen: ScopeSeen; acts: Pick<ScopeActs, 'linkSuggested'>; quiet: boolean; tableHref: string; open: (what: ScopeOpen) => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale);
  const { busy, error, save } = useSaving();
  const land = useLanding();
  const [linked, setLinked] = useState<{ words: string; undo: () => void } | null>(null);
  const loose = seen.deliverables.filter(({ work }) => work && !work.linked);
  const Link = quiet ? Second : Go;
  const key = 'scope-linked';
  const link = () =>
    save(async () => {
      const back = await acts.linkSuggested(loose);
      setLinked({
        words: scopeCount(locale, w.link.linked, loose.length),
        undo: () =>
          save(async () => {
            await back();
            setLinked(null);
          }),
      });
      land(key);
    });
  const lacks = seen.lacking > 0;
  const more = [
    ...(lacks && !seen.readOnly ? [{ words: w.excuse.action, onPress: () => open({ is: 'excuse' }) }] : []),
    { words: w.table.full, href: tableHref },
    { words: w.table.export, onPress: () => open({ is: 'export' }) },
  ];
  return (
    <View style={{ marginTop: 20, gap: 10 }}>
      <Acts>
        {linked ? (
          <Done {...linked} landing={key} />
        ) : loose.length && !seen.readOnly ? (
          <Link waiting={busy} onPress={link}>
            {scopeCount(locale, w.link.all, loose.length)}
          </Link>
        ) : null}
        {seen.readOnly ? null : (
          <>
            <Act small onPress={() => open({ is: 'new' })}>
              {byHandWords(locale).titles.deliverable}
            </Act>
            <Act small onPress={() => open({ is: 'add', id: null })}>
              {w.add.check}
            </Act>
          </>
        )}
        <Menu
          label={w.more}
          button={(way) => (
            <Act small {...way}>
              {w.more}
            </Act>
          )}
          groups={[more]}
        />
      </Acts>
      {error ? <Refused error={error} /> : null}
    </View>
  );
}

/** Where what was read from the contract is confirmed. */
const REVIEW = `${PAGE_HREF.documents}/review`;

/** No deliverable yet: whether the contract isn't here, isn't read or gave none, and the way to what comes next. One can always be written down, and with nobody to read the contract that is what comes next. */
function Begin({ found, contract, alone, readOnly, onAdd }: { found: number; contract: ContractStage | null; alone: boolean; readOnly: boolean; onAdd: () => void }) {
  const { locale, layout } = useLook();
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
    // The page ends under it, and what ends the page would lie over the light under its button.
    <View style={{ marginTop: 26, gap: 24, maxWidth: 620, paddingBottom: 32 }}>
      <Words tone="mute">{says}</Words>
      {found || !readOnly ? (
        <Acts>
          {alone && !found ? (
            <Go wide={layout === 'phone'} onPress={onAdd}>
              {add}
            </Go>
          ) : (
            <>
              <Go href={href} wide={layout === 'phone'}>
                {words}
              </Go>
              {readOnly ? null : <Act onPress={onAdd}>{add}</Act>}
            </>
          )}
        </Acts>
      ) : null}
    </View>
  );
}
