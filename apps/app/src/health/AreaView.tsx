/**
 * One area of Project health, behind its tile: what is wrong in it, in its own drawing or its own records, with the one
 * thing that helps it most, and everything that was checked. Schedule's has when the project ends and how that is worked out.
 */
import { useState, type ReactNode } from 'react';
import { healthDatesTitle, healthPageWords, interpolate, landsWords, partsWords, slipBasis, slipText, type HealthAt } from '@almodeer/i18n';
import { Slips } from '../drawings';
import { Act, DatedRow, Facts, GroupHeading, ListPanel, NotLoaded, PageHead, Row, Rows, Second, Tile, TileActs, TilePage, TileStack, useLook, useRest, useInFrame, Words, type Press } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { Checked } from './Checked';
import { askOf, checkedOf, datesOf, healthAt, heldOver, isDated, linesOf, type Area, type HealthLine } from './compose';
import type { HealthActs, HealthSeen } from './contract';
import { Finish } from './Finish';
import { Held } from './Held';
import { Money } from './Money';
import { HOME, type Opens } from './targets';
import { titleOf, useOpens } from './words';

/** The records shown before the rest are asked for. */
const MOST = 6;
/** As many dates or records stand about as tall as the measures beside them. */
const SHORT = 3;

export interface AreaViewProps {
  seen: HealthSeen;
  acts: HealthActs;
  area: Area;
  /** What stands open when the page comes. */
  opens?: { list?: boolean; method?: boolean } | undefined;
}

export function AreaView({ seen, acts, area, opens }: AreaViewProps) {
  const { locale, m } = useLook();
  const w = healthPageWords(locale);
  const home = { words: m.sponsor.report.pages.health, href: HOME };
  useInFrame({ name: interpolate(w.page, { area: area.name }), back: home });
  const at = healthAt(locale, seen);
  const press = useOpens(acts);
  const title = titleOf(at, seen, area);
  const ask = askOf(at, area, seen);
  const budget = area.domain === 'finance' && seen.budget && (seen.budget.forecast.spentMinor > 0n || seen.budget.forecast.earnedMinor > 0n) ? seen.budget : null;
  // With nothing in the money to settle, the one thing left to do in it is to look.
  const to = ask ? { words: ask.words, press: press(ask.opens) } : budget ? { words: w.checks.forecast_over.ask, press: { href: '/plan/budget' } } : null;
  const lines = linesOf(at, area);
  // What stands in the list is opened there, by its own name.
  const listed = !!ask && lines.slice(0, MOST).some(({ opens }) => opens && whereOf(opens) === whereOf(ask.opens));
  const act =
    to && !listed ? (
      <TileActs>
        <Second {...to.press} said={`${to.words}: ${title}`}>
          {to.words}
        </Second>
      </TileActs>
    ) : null;
  const wrong = wrongIn({ at, seen, area, lines, acts, budget, press, list: !!opens?.list, words: w });
  const [first, ...rest] = wrong;
  // What the head has said of a measure isn't said again beside it.
  const all = checkedOf(at, area, seen);
  const others = all.filter(({ words }) => slipText(words) !== title);
  const said = others.length > 0 && others.length < all.length;
  const checked = said ? w.alsoChecked : w.checked;
  const measures = <Checked of={said ? others : all} label={checked} />;
  const basis = datesOf(area).some(({ lands }) => lands) ? opening(slipBasis(locale, ['plan'])) : null;
  return (
    <TilePage head={<PageHead back={<BackTo {...home} />} title={area.name} stands={title} line={basis ?? undefined} />}>
      {first && (first.long || !rest.length) ? (
        <Tile size="lead" fits={!!rest.length} name={first.name}>
          {first.shows}
          {act}
        </Tile>
      ) : first ? (
        <TileStack size="lead" fills>
          {wrong.map(({ name, shows }, i) => (
            <Tile key={name} name={name}>
              {shows}
              {i === 0 ? act : null}
            </Tile>
          ))}
        </TileStack>
      ) : null}
      {/* A long first tile has the rest beside it, under the measures; a short one has them under itself. */}
      {first?.long && rest.length ? (
        <TileStack size="beside" fills>
          <Tile name={checked}>{measures}</Tile>
          {rest.map(({ name, shows }) => (
            <Tile key={name} name={name}>
              {shows}
            </Tile>
          ))}
        </TileStack>
      ) : (
        <Tile size={first ? 'beside' : 'full'} fits={wrong.some(({ long }) => long)} name={checked}>
          {measures}
          {first ? null : act}
        </Tile>
      )}
      {area.domain === 'schedule' ? (
        <>
          <GroupHeading>{w.tiles.ends}</GroupHeading>
          <Finish at={at} seen={seen} press={press} opens={opens} />
        </>
      ) : null}
    </TilePage>
  );
}

const whereOf = (opens: Opens) => ('task' in opens ? opens.task : opens.href);
const opening = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

interface Wrong {
  name: string;
  /** Longer than an area's few measures, which then stand no taller than they are. */
  long: boolean;
  shows: ReactNode;
}

/** What is wrong, a tile each: the dates on one calendar, the cost beside what it is worth, the weeks somebody holds, and every other record. */
function wrongIn({ at, seen, area, lines, acts, budget, press, list, words: w }: { at: HealthAt; seen: HealthSeen; area: Area; lines: readonly HealthLine[]; acts: HealthActs; budget: HealthSeen['budget']; press: (opens: Opens) => Press; list: boolean; words: ReturnType<typeof healthPageWords> }): Wrong[] {
  const { load } = seen;
  const dates = datesOf(area);
  const over = area.checks.some(({ key, state }) => key === 'over_capacity' && state === 'attention');
  const held = over && load && load !== 'unread' ? heldOver(load) : [];
  const others = dates.length ? w.dates.besides : w.tiles.wrong;
  return [
    dates.length ? { name: w.tiles.dates, long: dates.length > SHORT, shows: <Dates {...{ at, seen, acts, dates, list }} /> } : null,
    budget ? { name: w.tiles.money, long: false, shows: <Money budget={budget} /> } : null,
    over && load === 'unread' ? { name: w.tiles.load, long: false, shows: <NotLoaded error={null} onRetry={acts.retry} /> } : null,
    held.length && load && load !== 'unread' ? { name: w.tiles.load, long: true, shows: <Held today={seen.today} load={load} people={held} /> } : null,
    lines.length ? { name: others, long: lines.length > SHORT, shows: <Records lines={lines} today={seen.today} press={press} label={others} /> } : null,
  ].filter((one) => one !== null);
}

/** The contract dates that land late, on one calendar, and the same as a list. */
function Dates({ at, seen, acts, dates, list }: { at: HealthAt; seen: HealthSeen; acts: HealthActs; dates: ReturnType<typeof datesOf>; list: boolean }) {
  const { locale } = useLook();
  const [listed, setListed] = useState(list);
  const say = landsWords(locale, seen.today);
  const title = healthDatesTitle(at, dates.length);
  return (
    <>
      <Slips today={seen.today} label={title} dates={dates} onList={() => setListed(true)} />
      <Act small onPress={() => setListed(true)}>
        {partsWords(locale).asList}
      </Act>
      <ListPanel
        open={listed}
        onClose={() => setListed(false)}
        title={title}
        note={opening(slipBasis(locale, ['plan']))}
        groups={[
          {
            id: 'dates',
            items: dates.map((day) => {
              const stands = say.dateStands(day);
              return {
                id: day.id,
                name: day.name,
                note: day.lands ? say.fromTo(day.due, day.lands).said : undefined,
                end: (
                  <Words as="note" weight={stands.late ? '600' : undefined} tone={stands.late ? 'lateInk' : 'mute'}>
                    {stands.words}
                  </Words>
                ),
                open: { onPress: () => acts.task(day.id) },
              };
            }),
          },
        ]}
      />
    </>
  );
}

function Records({ lines, today, press, label }: { lines: readonly HealthLine[]; today: string; press: (opens: Opens) => Press; label: string }) {
  const { layout, locale } = useLook();
  const phone = layout === 'phone';
  const [all, setAll] = useState(false);
  const rest = useRest();
  const shown = all ? lines : lines.slice(0, MOST);
  const more = lines.length - shown.length;
  const far = shown.some(({ on }) => !!on && on.slice(0, 4) !== today.slice(0, 4));
  return (
    <>
      <Rows label={label}>
        {shown.map((line) => {
          const act = line.act ? (
            <Act small {...press(line.act.opens)}>
              {line.act.words}
            </Act>
          ) : undefined;
          const said = {
            name: line.name,
            note: line.notes.length > 1 ? <Facts of={line.notes} /> : line.notes[0],
            end: line.late ? (
              <Words as="note" weight="600" tone="lateInk">
                {line.late}
              </Words>
            ) : phone ? undefined : (
              act
            ),
            acts: phone && act,
            // Two ways to one place would be one too many.
            open: line.opens && !(line.act && whereOf(line.act.opens) === whereOf(line.opens)) ? press(line.opens) : undefined,
            landing: `record:${line.id}`,
          };
          return isDated(line) ? <DatedRow key={line.id} {...said} when={line.on ? { on: line.on, off: line.off } : null} today={today} two={far} /> : <Row key={line.id} {...said} plain />;
        })}
      </Rows>
      {more ? (
        <Act
          small
          onPress={() => rest(`record:${lines[MOST]!.id}`, () => setAll(true))}
          said={`${partsWords(locale).more(more)}: ${label}`}
        >
          {partsWords(locale).more(more)}
        </Act>
      ) : null}
    </>
  );
}
