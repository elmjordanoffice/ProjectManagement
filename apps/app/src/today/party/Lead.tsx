import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { calendarDaysBetween } from '@almodeer/domain';
import { headlines, isolateName, slipDay } from '@almodeer/i18n';
import { Stone, Steps } from '../../drawings';
import { Done, Facts, FigureLine, LateRows, LeadFoot, LeadLine, PinGrid, Row, Second, Sides, Tile, TileActs, useLook, Words } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { useDayPage } from '../day';
import { faceOf } from '../faces';
import { AskAct, AskPanel, useMineWords, type Asker } from '../mine/Ask';
import { lastWord } from '../mine/mine';
import { spoken } from '../says';
import { AskThem } from './Letters';
import { afterOf, dayOf, ownPiece, type Owe } from './party';
import { usePartySides, usePartyWords } from './usePartyDay';

/** Somebody on the client's or the vendor's side, asked about their own work. What waits for it on our side isn't said. */
export function useAsker(): Asker {
  const { today } = useDayPage();
  const { between } = usePartySides();
  const say = usePartyWords();
  return { myPersonId: between.myPersonId, manager: between.managerName, after: () => null, sees: say.seen(between.managerName), dated: (c) => c.due < today };
}

/** As many late pieces as the dark tile shows; the rest are among their commitments. */
const SHOWN = 2;

/** Their own side's late work, and on a phone the way to say when it will be done. */
export function PastTile({ late, asks }: { late: readonly Owe[]; /** Those the reader can answer for. */ asks: readonly Owe[] }) {
  const { layout } = useLook();
  const { go, me, today } = useDayPage();
  const say = usePartyWords();
  const mine = useMineWords();
  const by = useAsker();
  const phone = layout === 'phone';
  const seeing = (
    <Second {...go({ href: PAGE_HREF.commitments })} wide={phone}>
      {say.owed.open}
    </Second>
  );
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...mine.pastDate(late.length)} />
      <LateRows
        rows={late.slice(0, SHOWN).map((p) => {
          const days = calendarDaysBetween(p.due, today);
          // Whoever of their side answers for it, or the reader, whose side it is.
          return { id: p.taskId, who: you(p.owners[0]?.name ?? me, me), name: p.name, days, late: say.late(days), note: say.mine(p.due, p.agreed) };
        })}
      />
      <LeadFoot>
        {phone && asks.length ? (
          <AskAct of={asks.map(ownPiece)} by={by}>
            {seeing}
          </AskAct>
        ) : (
          seeing
        )}
      </LeadFoot>
    </Tile>
  );
}

/** Someone of the reader's own side: ink for the reader. */
const you = (name: string, me: string) => ({ ...faceOf({ name, side: 'client' }, me), side: name === me ? ('you' as const) : ('client' as const) });

/** What the reader's next piece needs first, the piece itself, and what comes after their part. When to expect the first is the tile's own button. */
function Way({ next, waits }: { next: Owe; /** The amber word that says it can't start yet; where the tile says so already, it isn't said again. */ waits: boolean }) {
  const { me } = useDayPage();
  const { between, sides } = usePartySides();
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
              {note(say.mine(next.due, next.agreed))}
            </>
          ),
        },
        ...(then ? [{ id: then.taskId, who: us, name: then.name, note: note(say.follows(then.due, then.agreed)) }] : []),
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
  const say = usePartyWords();
  const said = useLastSaid(next);
  const piece = isolateName(locale, next.name);
  return (
    <Tile size={size} name={said ? say.time.last : piece} under={said ? piece : undefined}>
      <Sides acts={<Give c={next} words={said ? say.time.change : say.time.say} />}>{said ? <Facts of={said} /> : <Words tone="mute">{say.mine(next.due, next.agreed)}</Words>}</Sides>
    </Tile>
  );
}

/** The next thing they owe: the days until it, what they last said of it, and the way to say it again. */
export function NextTile({ next, size }: { next: Owe; size: TileSize }) {
  const { locale } = useLook();
  const { say: words, today } = useDayPage();
  const say = usePartyWords();
  const mine = useMineWords();
  const on = dayOf(next, today);
  const days = calendarDaysBetween(today, on);
  const said = useLastSaid(next);
  return (
    <Tile size={size} name={mine.parts.nextDate}>
      {days > 0 ? (
        <FigureLine {...words.daysLeft(days)} note={next.name} />
      ) : (
        <>
          <Words as="title" style={{ marginTop: 6 }}>
            {days ? say.mine(next.due, next.agreed) : words.tiles.isToday}
          </Words>
          <Words as="note" tone="mute">
            {next.name}
          </Words>
        </>
      )}
      {said ? (
        <View style={{ marginTop: 14 }}>
          <Words as="note" weight="600">
            {say.time.last}
          </Words>
          <Facts of={said} />
        </View>
      ) : null}
      <Give c={next} words={said ? say.time.change : say.time.say} />
      {days > 0 ? <PinGrid today={today} pins={[{ id: 'due', on, words: slipDay({ locale, today }, on, true) }]} said={`${next.name}: ${words.date(on)}.`} /> : null}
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

/** Their own late work where a delivery leads the page: a row each, answered over the page. */
export function LateRow({ c }: { c: Owe }) {
  const { today } = useDayPage();
  const say = usePartyWords();
  const by = useAsker();
  const [open, setOpen] = useState(false);
  const piece = useMemo(() => ownPiece(c), [c]);
  return (
    <>
      <Row
        name={c.name}
        note={
          c.overdue ? (
            <Words as="note" weight="600" tone="lateInk">
              {say.late(calendarDaysBetween(c.due, today))}
            </Words>
          ) : (
            say.mine(c.due, c.agreed)
          )
        }
        open={{ onPress: () => setOpen(true) }}
        caret
      />
      <AskPanel c={open ? piece : null} by={by} onClose={() => setOpen(false)} />
    </>
  );
}
