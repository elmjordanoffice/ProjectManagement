import type { CommitmentPageWords } from '@almodeer/i18n';
import { useState } from 'react';
import { View } from 'react-native';
import { Face } from '../../drawings';
import { Act, HEARD, Nothing, Rows, Target, useLook, Words } from '../../kit';
import { web } from '../../ui/web';
import { PieceRow } from './Holding';
import { Say } from './Say';
import { landing, landsLate, opened, standing, type Between, type Piece, type Pieces } from './view';
import { Basis } from './Waits';

interface ByPartyProps {
  w: CommitmentPageWords;
  pieces: Pieces;
  partyHref: (id: string) => string;
  onOpen: (id: string) => void;
}

/** What each outside party owes and what it is owed, on one line of days. */
export function ByParty({ w, pieces, partyHref, onOpen }: ByPartyProps) {
  const { layout } = useLook();
  if (pieces.parties.length === 0) return <Nothing words={w.noParties} />;
  return (
    <>
      {pieces.parties.map((party, i) => (
        <View key={party.id} role="region" aria-label={party.name} style={{ marginTop: i ? 34 : 0 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16, minHeight: 48 }}>
            <Words as="name" heading={2} record="whole" style={{ flexShrink: 1 }}>
              {party.name}
            </Words>
            <Act small href={partyHref(party.id)} said={`${w.openParty}: ${party.name}`}>
              {w.openParty}
            </Act>
          </View>
          <Ledger w={w} party={party} today={pieces.today} onOpen={onOpen} phone={layout === 'phone'} />
          {[...party.they, ...party.we].some((p) => landsLate(w, p)) ? <Basis w={w} linked={false} /> : null}
        </View>
      ))}
    </>
  );
}

/** Between the two sides, where the days stand. */
const DAYS = 112;

/** What is still open on both sides; what was kept stands behind one line. */
function Ledger({ w, party, today, onOpen, phone }: { w: CommitmentPageWords; party: Between; today: string; onOpen: (id: string) => void; phone: boolean }) {
  const { c, scale } = useLook();
  const [all, setAll] = useState(false);
  const kept = [...party.they, ...party.we].filter((p) => p.state === 'done').length;
  const shown = (side: readonly Piece[]) => (all ? side : side.filter((p) => p.state !== 'done'));
  const [they, we] = [shown(party.they), shown(party.we)];
  const more =
    kept > 0 ? (
      <Act small opens={{ id: `kept-${party.id}`, open: all }} onPress={() => setAll(!all)}>
        {`${w.groups.kept}: ${w.number(kept)}`}
      </Act>
    ) : null;
  if (phone)
    return (
      <>
        {([[w.theyOwe, they], [w.weOwe, we]] as const).map(([title, side]) =>
          side.length ? (
            <View key={title} style={{ marginTop: 14 }}>
              <Words as="note" weight="600" heading={3}>
                {title}
              </Words>
              <Rows label={title}>
                {side.map((p) => (
                  <PieceRow key={p.id} w={w} c={p} onOpen={onOpen} />
                ))}
              </Rows>
            </View>
          ) : null,
        )}
        {more}
      </>
    );
  const lines = [...they.map((p) => ({ p, theirs: true })), ...we.map((p) => ({ p, theirs: false }))].sort((a, b) => a.p.due.localeCompare(b.p.due) || a.p.row - b.p.row);
  // Today stands between what was due and what is to come, where there is something on both sides of it.
  const turn = lines.findIndex(({ p }) => p.due >= today);
  const half = { flex: 1, minWidth: 0 } as const;
  const days = DAYS * Math.min(scale, 1.5);
  const head = (words: string) => (
    <View role={words ? 'columnheader' : 'cell'} style={half}>
      <Words as="note" weight="600">
        {words}
      </Words>
    </View>
  );
  return (
    <>
      <View role="table" aria-label={party.name}>
        <View role="row" style={{ flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderColor: c.planned }}>
          {head(they.length ? w.theyOwe : '')}
          <View role="columnheader" style={{ width: days }}>
            <Words style={HEARD}>{w.list.due}</Words>
          </View>
          {head(we.length ? w.weOwe : '')}
        </View>
        {lines.map(({ p, theirs }, i) => (
          <View key={p.id} role="rowgroup">
            {i > 0 && i === turn ? (
              <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, height: 2, backgroundColor: c.today }} />
                <View style={{ width: days, alignItems: 'center' }}>
                  <Words as="small" weight="600" tone="today">
                    {w.today}
                  </Words>
                </View>
                <View style={{ flex: 1, height: 2, backgroundColor: c.today }} />
              </View>
            ) : null}
            <View role="row" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, borderBottomWidth: i + 1 === turn ? 0 : 1, borderColor: c.hair }}>
              <View role="cell" style={half}>{theirs ? <Owed w={w} p={p} onOpen={onOpen} /> : null}</View>
              <View role="cell" style={{ width: days }}>
                <Words as="note" weight="500" align="center" figures tone={p.state === 'late' ? 'lateInk' : 'ink'}>
                  {w.due(p.due, p.otherDue)}
                </Words>
              </View>
              <View role="cell" style={half}>{theirs ? null : <Owed w={w} p={p} onOpen={onOpen} />}</View>
            </View>
          </View>
        ))}
      </View>
      {more}
    </>
  );
}

function Owed({ w, p, onOpen }: { w: CommitmentPageWords; p: Piece; onOpen: (id: string) => void }) {
  const first = p.owners[0];
  const plain = p.state !== 'late' && p.state !== 'done' && !p.delivered;
  // Its date stands in the middle, so only the day it lands is said here.
  const ends = plain ? opened(landing(w, p)) : standing(w, p, { brief: true });
  return (
    <Target to={{ onPress: () => onOpen(p.id) }} ring="inside" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 }}>
      {({ hovered }) => (
        <>
          <Face size="small" side={first?.side ?? 'none'} {...(first ? { initials: first.initials } : null)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Words weight="500" record tight style={hovered ? web({ textDecorationLine: 'underline', textUnderlineOffset: '4px' }) : undefined}>
              {p.name}
            </Words>
            {plain ? (
              <Words as="note" tone="mute">
                {p.owners.length ? w.names(p.owners.map((o) => o.name)) : w.nobody}
              </Words>
            ) : null}
            {ends.length ? (
              <Words as="note">
                <Say of={ends} />
              </Words>
            ) : null}
          </View>
        </>
      )}
    </Target>
  );
}
