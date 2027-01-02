import { useQuery } from '@tanstack/react-query';
import type { TileSize } from '@almodeer/tokens';
import { landsWords, ownDay, unlinkedItsWords } from '@almodeer/i18n';
import { Face, useSlipList } from '../../drawings';
import { DatedRow, DayCards, Facts, Lines, ListPanel, Row, Rows, Tile, useLook, Words, type DayCardsProps } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { personOf } from '../../registers/log/who';
import { registerHref } from '../../registers/registerHref';
import { usePeople } from '../../screens/hooks';
import { lineWords } from '../../since/lines';
import type { SponsorHome } from '../../status/data';
import { topRisks } from '../../status/words';
import { useDayPage } from '../day';
import { NOBODY } from '../faces';
import { useSince } from '../useSince';
import { useSponsorWords } from './Decide';
import { everyDate, nextDates, otherDates } from './sponsor';

/** How many dates stand on the page; every other is in the list behind the arrow. */
const DATES = 3;

/** The dates the contract sets beside go-live, each with how it stands. */
export function DatesTile({ home }: { home: SponsorHome }) {
  const { locale } = useLook();
  const { open, over, say: words, shut, today } = useDayPage();
  const say = useSponsorWords();
  const lands = landsWords(locale, today);
  // What they rest on is said once, under the name. Where some have no day at the pace, each of those says that it rests on the plan.
  const rests = home.milestones.some((m) => !m.key && m.due && m.atPace) ? 'pace' : 'plan';
  const dates = otherDates(home.milestones, rests === 'pace' ? say.dates.plan : null, unlinkedItsWords(locale).title);
  const every = everyDate(home.milestones);
  const landing = dates.some((d) => d.lands && !d.note);
  const cards = nextDates(dates, DATES)
    .map((d): DayCardsProps['cards'][number] => {
      const { words: stands, late } = lands.dateStands({ due: d.due, lands: d.lands, met: d.met, metOn: d.metOn, delivered: d.delivered });
      // What won't be met has the day it comes to: the day it was promised for is said under it.
      if (late && !d.met && d.lands) return { id: d.id, on: d.lands, tone: 'late', name: d.name, note: [lands.lateFrom(d.due, d.lands), d.note].filter(Boolean).join('. ') };
      // One that is expected on no day has its contract's date over its name, and that alone.
      const known = d.met || d.delivered || d.lands;
      return { id: d.id, on: ownDay(d.due), tone: d.met || d.delivered ? 'agreed' : 'time', name: d.name, note: [d.due.or ? words.orOn(d.due.or) : d.due.off ? words.soBy(d.due.off) : null, known ? stands : null, d.note].filter(Boolean).join('. ') };
    })
    .sort((a, b) => a.on.localeCompare(b.on));
  return (
    <Tile size="full" name={say.dates.title} under={landing ? say.dates[rests] : undefined} open={every && every.milestones.length > cards.length ? { words: say.dates.all, onPress: () => open('dates') } : undefined}>
      <DayCards cards={cards} none="" />
      {every ? <EveryDate of={every} today={today} open={over === 'dates'} onClose={shut} /> : null}
    </Tile>
  );
}

function EveryDate({ of, today, open, onClose }: { of: NonNullable<ReturnType<typeof everyDate>>; today: string; open: boolean; onClose: () => void }) {
  return <ListPanel {...useSlipList({ today, ...of })} open={open} onClose={onClose} />;
}

type Entry = ReturnType<typeof useRisks>[number];

/** The confirmed risks that are open. Nothing can make a finished project worse. */
export function useRisks(home: SponsorHome | undefined) {
  const { projectId } = useDayPage();
  const entries = useQuery(useTRPC().registers.entries.queryOptions({ projectId, view: 'risks' }));
  return (!home || home.status.shown === 'finished' ? [] : (entries.data?.entries ?? [])).filter((e) => e.kind === 'risk' && e.state === 'confirmed' && e.open);
}

/** The three risks that matter most, each with what is planned for it, who looks after it and when it is looked at again. */
export function RisksTile({ of, size }: { of: readonly Entry[]; size: TileSize }) {
  const { go } = useDayPage();
  const say = useSponsorWords();
  const parties = usePeople().data?.parties ?? [];
  const top = topRisks(of);
  return (
    <Tile size={size} name={say.worse.title} open={of.length > top.length ? { words: say.allRisks(of.length), ...go({ href: registerHref('risks') }) } : undefined}>
      <Rows>
        {top.map((risk) => {
          const planned = 'response' in risk.fields ? (risk.fields.response?.trim() ?? '') : '';
          const owner = risk.owner?.onProject ? risk.owner : null;
          return (
            <Row
              key={risk.id}
              face={<Face {...(owner ? personOf({ parties }, owner) : NOBODY)} size="small" />}
              name={risk.title}
              note={
                <Lines
                  of={[
                    planned ? (
                      <Words key="planned" as="note" tone="mute" record>
                        {planned}
                      </Words>
                    ) : (
                      say.worse.nothing
                    ),
                    <Facts key="who" of={[owner ? say.person(owner.name) : say.worse.noOwner, risk.reviewOn ? say.review(risk.reviewOn) : null]} />,
                  ]}
                />
              }
              open={go({ href: registerHref('risks', risk.id) })}
            />
          );
        })}
      </Rows>
    </Tile>
  );
}

/** What changed since their last visit. The managers' own visits aren't the sponsor's, so the preview has none. */
export function useNews(preview: boolean) {
  const { list } = useSince(useDayPage());
  return preview ? [] : (list.data?.lines ?? []);
}

/** How many of the changes stand on the page. */
const NEWS = 3;

/** What changed since the sponsor last looked, the newest first. */
export function NewsTile({ of, size }: { of: ReturnType<typeof useNews>; size: TileSize }) {
  const { locale } = useLook();
  const page = useDayPage();
  const { follow } = useSince(page);
  const say = useSponsorWords();
  return (
    <Tile size={size} name={say.since.title} open={{ words: say.since.all, onPress: () => page.open('since') }}>
      <Rows>
        {of.slice(0, NEWS).map((line) => (
          <DatedRow key={line.id} when={{ on: line.overdueOn ?? line.day }} today={page.today} name={<Words weight="500">{lineWords(locale, line).text}</Words>} note={line.who} open={{ onPress: () => follow(line) }} />
        ))}
      </Rows>
    </Tile>
  );
}
