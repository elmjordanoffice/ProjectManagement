import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { calendarDaysBetween } from '@almodeer/domain';
import { headlines, isolateName } from '@almodeer/i18n';
import { Steps, Stone, Tick } from '../../drawings';
import { Done, Facts, LeadFoot, LeadLine, Second, Sides, Third, Tile, TileActs, useLook, Words } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { useDayPage } from '../day';
import { dueDay } from '../due';
import { faceOf } from '../faces';
import { DRAWN } from '../AsideParts';
import { AskAct, AskPanel, useMineWords, type Asker } from '../mine/Ask';
import { HandEnds, HandSays, NextTile } from '../hand/Parts';
import { leaving } from '../leave';
import { lastWord, ownMatter } from '../mine/mine';
import { spoken } from '../says';
import { AskThem } from './Letters';
import { afterOf, dayOf, namedIn, ownPiece, SAID, type Owe } from './party';
import { usePartySides, usePartyWords } from './usePartyDay';

/** Somebody on the client's or the vendor's side, asked about their own work. What waits for it on our side isn't said. */
export function useAsker(): Asker {
  const { today } = useDayPage();
  const { between } = usePartySides();
  const say = usePartyWords();
  return { myPersonId: between.myPersonId, manager: between.managerName, after: () => null, sees: say.seen(between.managerName), dated: (c) => c.due < today };
}

/** Work of their own side that is late, or that the reader was asked about: by when, whose it is, and the way to say when it will be done. */
export function PieceTile({ name, piece, mine: answers }: { name: string; /** Null where it is on none of the reader's lists any more. */ piece: Owe | null; /** The reader can answer for it. */ mine: boolean }) {
  const { layout } = useLook();
  const { acts, go, say: words, today, visit } = useDayPage();
  const say = usePartyWords();
  const mine = useMineWords();
  const by = useAsker();
  const phone = layout === 'phone';
  const days = piece ? calendarDaysBetween(piece.due, today) : 0;
  const { value, words: late } = words.daysOff(days);
  const matter = piece && ownMatter(visit.shown, piece.taskId);
  const leave = matter ? leaving(matter, { acts, say: words }) : null;
  const asks = piece !== null && answers;
  const way = go({ href: PAGE_HREF.commitments });
  // On a wide window the way to look is the round arrow, wherever something stands in the foot to be done.
  const cornered = asks && !phone;
  const seeing = cornered ? null : (
    <Second {...way} wide={phone}>
      {say.owed.open}
    </Second>
  );
  return (
    <Tile tone="lead" size="lead">
      <HandSays high={SAID}>
        <LeadLine {...(piece?.overdue ? { figure: value, words: late } : mine.left(Math.max(0, -days), true))} open={cornered ? { ...way, words: say.owed.open } : undefined} />
        <View style={{ marginTop: phone ? 12 : 18, gap: 4 }}>
          <Words as="name" record="whole" heading={3} balance>
            {name}
          </Words>
          {/* Whoever of their side answers for it, where that isn't the reader. */}
          {answers || !piece?.owners[0] ? null : (
            <Words as="note" tone="mute" record>
              {piece.owners[0].name}
            </Words>
          )}
          {piece ? (
            <Words as="note" weight="600" tone={piece.overdue ? 'lateInk' : 'ink'}>
              {say.mine(dueDay(piece), piece.agreed)}
            </Words>
          ) : null}
        </View>
        {piece?.overdue && days >= DRAWN ? (
          <View style={{ marginTop: phone ? 14 : 24 }}>
            <Tick days={days} tone="late" />
          </View>
        ) : null}
      </HandSays>
      <LeadFoot>
        {asks ? (
          <AskAct of={[ownPiece(piece)]} by={by}>
            {seeing}
          </AskAct>
        ) : (
          <>
            {seeing}
            {leave && matter ? <Third onPress={() => void visit.act(matter.key, leave.does)}>{leave.words}</Third> : null}
          </>
        )}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** The same behind it. */
export function PieceNext({ of, name, piece, mine: answers, size }: { of: string; name: string; piece: Owe | null; mine: boolean; size: TileSize }) {
  const { hand, today } = useDayPage();
  const say = usePartyWords();
  const mine = useMineWords();
  return <NextTile of={of} size={size} name={say.owed.you} what={name} on={piece && dayOf(piece, today)} by={piece && say.mine(dueDay(piece), piece.agreed)} does={!piece || !answers ? hand.bring : piece.overdue ? mine.row.sayWhen : mine.row.asIs} />;
}

/** Someone of the reader's own side: ink for the reader. */
const you = (name: string, me: string) => ({ ...faceOf({ name, side: 'client' }, me), side: name === me ? ('you' as const) : ('client' as const) });

/** What the reader's next piece needs first, the piece itself, and what comes after their part. When to expect the first is the tile's own button. */
function Way({ next, waits }: { next: Owe; /** The amber word that says it can't start yet; where the tile says so already, it isn't said again. */ waits: boolean }) {
  const { me } = useDayPage();
  const { between, readsContract, sides } = usePartySides();
  const say = usePartyWords();
  const then = afterOf(sides, next);
  const us = faceOf({ name: between.managerName ?? say.manager, side: 'internal' }, me);
  const note = (words: string) => (
    <Words as="note" tone="mute">
      {words}
    </Words>
  );
  return (
    <Steps
      steps={[
        { id: 'needs', who: us, name: say.needs(next.needs), note: null },
        {
          id: next.taskId,
          who: you(me, me),
          name: next.name,
          note: (
            <>
              {waits ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Stone state="risk" />
                  <Words as="note" weight="600" tone="riskInk">
                    {say.waits(next.needs, true)}
                  </Words>
                </View>
              ) : null}
              {note(say.mine(dueDay(next), next.agreed))}
            </>
          ),
        },
        ...(then ? [{ id: then.taskId, who: us, name: then.name, note: note(say.follows(dueDay(then), namedIn(then, readsContract))) }] : []),
      ]}
      after={null}
    />
  );
}

/** The question to whoever runs the project: when can they expect it? */
function AskWhen({ next, leads }: { next: Owe; leads: boolean }) {
  const { layout } = useLook();
  const { between } = usePartySides();
  const say = usePartyWords();
  return <AskThem id={`when.${next.taskId}`} about={{ name: next.name, needs: next.needs }} words={say.askWhen(next.needs, between.managerName)} as={leads ? 'go' : 'second'} arrow={leads} wide={leads && layout === 'phone'} />;
}

/** What they owe next is due, and can't start before something of ours reaches them. */
export function OursTile({ next, leads }: { next: Owe; /** Asking for it is the page's action. */ leads: boolean }) {
  const { layout, locale } = useLook();
  const { today } = useDayPage();
  const phone = layout === 'phone';
  const way = (
    <View style={{ marginTop: phone ? 24 : 26 }}>
      <Way next={next} waits />
    </View>
  );
  return (
    <Tile tone="lead" size="lead">
      <LeadLine words={spoken(headlines.client.ours({ locale, today }, { n: next.needs }))} />
      {phone ? null : way}
      <LeadFoot>
        <AskWhen next={next} leads={leads} />
      </LeadFoot>
      {/* On a phone the way to ask comes first, or the tab bar would cover it. */}
      {phone ? way : null}
    </Tile>
  );
}

/** What their next piece needs first, while its date is still far off. */
export function FirstTile({ next, size }: { next: Owe; size: TileSize }) {
  const say = usePartyWords();
  return (
    <Tile size={size} name={say.steps.first}>
      <View style={{ marginTop: 14 }}>
        <Way next={next} waits={false} />
      </View>
      <TileActs>
        <AskWhen next={next} leads={false} />
      </TileActs>
    </Tile>
  );
}

/** What the reader last said of a piece, as facts; null where they haven't said a thing. */
function useLastSaid(c: Owe) {
  const { between } = usePartySides();
  const say = usePartyWords();
  const word = lastWord(between, c);
  return word?.checkedOn ? say.last({ percent: c.percentComplete, level: word.confidence, on: word.checkedOn, day: word.expectedOn }) : null;
}

/** What they last said of a piece that can't start yet, where the contract's days aren't known: it can still be said again. */
export function SaidTile({ next, size }: { next: Owe; size: TileSize }) {
  const { locale } = useLook();
  const { today } = useDayPage();
  const say = usePartyWords();
  const mine = useMineWords();
  const said = useLastSaid(next);
  const piece = isolateName(locale, next.name);
  // Its day can have passed while it waited for what it needs, and isn't asked about then.
  const past = (next.otherDue ?? next.due) < today;
  return (
    <Tile size={size} name={said ? say.time.last : piece} under={said ? piece : undefined}>
      <Sides acts={<Give c={next} words={said ? say.time.change : past ? say.time.give : say.time.say} />}>{said ? <Facts of={said} /> : <Words tone="mute">{past ? mine.ask.when : mine.holds(next.due, next.otherDue)}</Words>}</Sides>
    </Tile>
  );
}

/** The way to answer for a piece nobody asked about, over the page; what was said on this visit takes its place. */
export function Give({ c, words }: { c: Owe; words: string }) {
  const { visit } = useDayPage();
  const { between } = usePartySides();
  const say = usePartyWords();
  const by = useAsker();
  const [open, setOpen] = useState(false);
  const piece = useMemo(() => ownPiece(c), [c]);
  // Whoever isn't on the piece themselves can't answer for it.
  if (lastWord(between, c) === null) return null;
  const key = `own:${c.taskId}`;
  const { did } = visit.of(key);
  return (
    <>
      <TileActs>
        {did ? <Done {...did} landing={key} /> : null}
        <Second onPress={() => setOpen(true)} landing={did ? undefined : key} said={say.about(did ? say.time.change : words, c.name)}>
          {did ? say.time.change : words}
        </Second>
      </TileActs>
      <AskPanel c={open ? piece : null} by={by} onClose={() => setOpen(false)} />
    </>
  );
}
