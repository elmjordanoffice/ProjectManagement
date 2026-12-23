import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { healthDatesTitle, healthMoneyTitle, healthPageWords, healthTitle, landsWords, partsWords, slipBasis, type HealthAt } from '@almodeer/i18n';
import { Slips } from '../drawings';
import { Act, DatedRow, Facts, Go, Heading, ListPanel, NotLoaded, Row, Rows, Second, useLanding, useLook, Words, type Press } from '../kit';
import { askOf, checkedOf, datesOf, heldOver, isDated, linesOf, type Area, type HealthLine } from './compose';
import { Checked } from './Checked';
import type { HealthActs, HealthSeen } from './contract';
import { Held } from './Held';
import { Money } from './Money';
import type { Opens } from './targets';
import { Two } from '../registers/Two';

/** Where the page goes when an area is pressed on a phone, whose areas stand over it. */
export const AREA = 'health-area';
/** The records shown before the rest are asked for. */
const MOST = 6;

export interface OpenAreaProps {
  at: HealthAt;
  seen: HealthSeen;
  area: Area;
  acts: HealthActs;
  opens?: { list?: boolean } | undefined;
}

/** One area: what is wrong in it, in its own drawing or its own records, the one thing that helps it most, and everything that was checked. */
export function OpenArea(props: OpenAreaProps) {
  const { at, seen, area, acts } = props;
  const { locale, layout } = useLook();
  const w = healthPageWords(locale);
  const phone = layout === 'phone';
  const dates = datesOf(area);
  const title = titleOf(at, seen, area, dates.length);
  const ask = askOf(at, area, seen);
  const press = (opens: Opens): Press => ('task' in opens ? { onPress: () => acts.task(opens.task) } : { href: opens.href });
  const main = ask ? (
    <Go {...press(ask.opens)} said={`${ask.words}: ${title}`} wide={phone}>
      {ask.words}
    </Go>
  ) : null;
  const budget = area.domain === 'finance' && seen.budget && (seen.budget.forecast.spentMinor > 0n || seen.budget.forecast.earnedMinor > 0n) ? seen.budget : null;
  // With nothing in it to settle, the one thing left to do in it is to look.
  const look = !main && budget ? <Second href="/plan/budget">{w.checks.forecast_over.ask}</Second> : null;
  const checked = checkedOf(at, area, seen);
  const head = (
    <>
      <Head end={phone ? null : (main ?? look)}>{title}</Head>
      {dates.some(({ lands }) => lands) ? (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {opening(slipBasis(locale, ['plan']))}
        </Words>
      ) : null}
      {phone && (main ?? look) ? <View style={{ marginTop: 14 }}>{main ?? look}</View> : null}
    </>
  );
  if (!area.lead && !budget)
    return (
      <View testID={`health-${area.domain}`} style={{ maxWidth: 760 }}>
        {head}
        <View style={{ marginTop: 8 }}>
          <Checked of={checked} label={w.checked} />
        </View>
      </View>
    );
  return (
    <View testID={`health-${area.domain}`}>
      <Two of={8}>
        <View>
          {head}
          <Shown {...props} dates={dates} budget={budget} press={press} />
        </View>
        <View>
          <Heading>{w.checked}</Heading>
          <View style={{ marginTop: 8 }}>
            <Checked of={checked} label={w.checked} />
          </View>
        </View>
      </Two>
    </View>
  );
}

/** Its heading keeps to its own column, so a long one takes a second line beside the act and never the act under it. */
function Head({ end, children }: { end: ReactNode; children: string }) {
  const { layout, scale } = useLook();
  const beside = layout !== 'phone' && scale < 1.6;
  const heading = <Heading id={AREA}>{children}</Heading>;
  if (!end) return heading;
  return (
    <View style={beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 32 } : { alignItems: 'flex-start', gap: 14 }}>
      <View style={beside ? { flex: 1, minWidth: 0 } : null}>{heading}</View>
      {end}
    </View>
  );
}

const opening = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

function titleOf(at: HealthAt, { budget }: HealthSeen, area: Area, dates: number): string {
  if (area.little) return healthPageWords(at.locale).feeds[area.feed].says.replace('{yet}', at.running ? healthPageWords(at.locale).yet : '');
  if (dates) return healthDatesTitle(at, dates);
  const more = budget ? budget.forecast.spentMinor - budget.forecast.earnedMinor : 0n;
  if (area.lead?.key === 'forecast_over' && more > 0n) return healthMoneyTitle(at, more);
  return healthTitle(at, area.domain, area.lead);
}

/** What is wrong: the dates on one calendar, the cost beside what it is worth, the weeks somebody holds, and every other record under them. */
function Shown({ at, seen, area, acts, opens, dates, budget, press }: OpenAreaProps & { dates: ReturnType<typeof datesOf>; budget: HealthSeen['budget']; press: (opens: Opens) => Press }) {
  const { locale } = useLook();
  const w = healthPageWords(locale);
  const [listed, setListed] = useState(!!opens?.list);
  const say = landsWords(locale, seen.today);
  const over = area.checks.some(({ key, state }) => key === 'over_capacity' && state === 'attention');
  const held = over && seen.load && seen.load !== 'unread' ? heldOver(seen.load) : [];
  const lines = linesOf(at, area);
  return (
    <>
      {dates.length ? (
        <View style={{ marginTop: 18 }}>
          <Slips today={seen.today} label={healthDatesTitle(at, dates.length)} dates={dates} onList={() => setListed(true)} />
          <Act small onPress={() => setListed(true)}>
            {partsWords(locale).asList}
          </Act>
          <ListPanel
            open={listed}
            onClose={() => setListed(false)}
            title={healthDatesTitle(at, dates.length)}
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
        </View>
      ) : null}
      {budget ? <Money at={at} budget={budget} /> : null}
      {over && seen.load === 'unread' ? (
        <View style={{ marginTop: 18 }}>
          <NotLoaded error={null} onRetry={acts.retry} />
        </View>
      ) : null}
      {held.length && seen.load && seen.load !== 'unread' ? <Held today={seen.today} load={seen.load} people={held} /> : null}
      {lines.length ? (
        <View style={{ marginTop: dates.length || budget || held.length ? 28 : 8 }}>
          {dates.length ? (
            <View style={{ marginBottom: 4 }}>
              <Heading size="name">{w.dates.besides}</Heading>
            </View>
          ) : null}
          <Records lines={lines} today={seen.today} press={press} label={dates.length ? w.dates.besides : area.name} />
        </View>
      ) : null}
    </>
  );
}

function Records({ lines, today, press, label }: { lines: readonly HealthLine[]; today: string; press: (opens: Opens) => Press; label: string }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const land = useLanding();
  const shown = all ? lines : lines.slice(0, MOST);
  const more = lines.length - shown.length;
  const far = shown.some(({ on }) => !!on && on.slice(0, 4) !== today.slice(0, 4));
  return (
    <>
      <Rows label={label}>
        {shown.map((line) => {
          const said = {
            name: line.name,
            note: line.notes.length > 1 ? <Facts of={line.notes} /> : line.notes[0],
            end: line.late ? (
              <Words as="note" weight="600" tone="lateInk">
                {line.late}
              </Words>
            ) : undefined,
            open: line.opens ? press(line.opens) : undefined,
            landing: `record:${line.id}`,
          };
          return isDated(line) ? <DatedRow key={line.id} {...said} when={line.on ? { on: line.on } : null} today={today} two={far} /> : <Row key={line.id} {...said} plain />;
        })}
      </Rows>
      {more ? (
        <Act
          small
          onPress={() => {
            setAll(true);
            land(`record:${lines[MOST]!.id}`);
          }}
          said={`${partsWords(locale).more(more)}: ${label}`}
        >
          {partsWords(locale).more(more)}
        </Act>
      ) : null}
    </>
  );
}
