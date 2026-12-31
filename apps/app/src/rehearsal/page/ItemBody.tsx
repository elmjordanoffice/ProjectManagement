import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { clauseLabel, isolate, slipText, type RehearsalPageWords } from '@almodeer/i18n';
import { Clause } from '../../contract/clauses';
import { Bits } from '../../health/Bits';
import { Act, useLook, usePage, Words, type Person } from '../../kit';
import { sideOf } from '../../registers/log/who';
import { initialsOf } from '../../ui/initials';
import { Answering } from './Answering';
import { Changes } from './Changes';
import { clauseNamed, type Item } from './items';
import { STONE, AFTER, isApart } from './ItemRow';
import { Moves } from './Moves';
import { pictureOf } from './picture';
import type { RoomActs, RoomPage } from './usePage';
import { Why } from './Why';

/** One way to fail, open: when it bites, what it moves, what could change it, why it could happen, and the answer. */
export function ItemBody({ item, name, page, acts, w }: { item: Item; name: string; page: RoomPage; acts: RoomActs; w: RehearsalPageWords }) {
  const { layout, scale } = useLook();
  const { wide } = usePage();
  const phone = layout === 'phone';
  const beside = wide && scale < 1.6;
  const [tried, setTried] = useState(false);
  const [why, setWhy] = useState(false);
  const picture = useMemo(() => (page.asIs && page.plan ? pictureOf(item, page.asIs, page.plan.tasks) : null), [item, page.asIs, page.plan]);
  const who = useMemo(() => {
    const all = new Map(page.parties.flatMap((party) => party.people.map((p): [string, Person] => [p.id, { name: p.name, initials: initialsOf(p.name), side: sideOf(party.kind) }])));
    return (id: string) => all.get(id) ?? null;
  }, [page.parties]);
  const rested = !!item.lead && slipText(w.wholeWhen(item.lead, !item.way).before).includes(w.toPlan);
  // What a press on "Open in What if…" opens with is what the drawing shows: the exact change, where it found one.
  const tries = (picture?.kind === 'reach' && picture.sooner?.change) || item.tries;
  const changes = item.changes.length ? (
    <View>
      <Words weight="600" heading={3}>
        {page.asIs ? w.couldChange : w.couldHave}
      </Words>
      <Changes item={item} picture={picture} tried={tried} onTry={setTried} page={page} w={w} />
    </View>
  ) : null;
  return (
    <>
      {item.lead ? <When item={item} page={page} w={w} /> : null}
      <View style={{ marginTop: phone ? 14 : 24, ...(beside ? { flexDirection: 'row', columnGap: 48 } : { gap: 24 }) }}>
        <View style={beside ? { flex: 2.1, minWidth: 0 } : null}>{picture ? <Moves of={picture} tried={tried} rested={rested} page={page} w={w} who={who} /> : <Why item={item} page={page} w={w} />}</View>
        {changes ? <View style={beside ? { flex: 1, minWidth: 0 } : null}>{changes}</View> : null}
      </View>
      {picture ? (
        <View style={{ marginTop: phone ? 10 : 14 }}>
          <Act small opens={{ id: `why:${item.id}`, open: why }} onPress={() => setWhy(!why)}>
            {w.why}
          </Act>
          {why ? (
            <View nativeID={`why:${item.id}`} style={{ marginTop: 6 }}>
              <Why item={item} page={page} w={w} />
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ marginTop: phone ? 18 : 22 }}>
        <Answering item={item} name={name} tries={tries} page={page} acts={acts} w={w} />
      </View>
    </>
  );
}

/** When it bites, with the clause its date stands on. */
function When({ item, page, w }: { item: Item; page: RoomPage; w: RehearsalPageWords }) {
  const { layout, scale, locale } = useLook();
  const phone = layout === 'phone';
  const under = phone && !isApart(usePage().width, scale);
  const { before, source, after } = w.wholeWhen(item.lead!, !item.way);
  const at = clauseNamed(source, page.quotes);
  return (
    <Words as={phone ? 'note' : 'body'} tone="mute" style={{ maxWidth: 760, ...(under ? { paddingStart: STONE * scale + AFTER } : null) }}>
      <Bits of={before} />
      {at ? <Clause at={at} after={after} /> : `${source ? ` (${isolate(clauseLabel(locale, source))})` : ''}${after}`}
    </Words>
  );
}
