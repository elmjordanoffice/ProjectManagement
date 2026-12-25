import type { TileSize } from '@almodeer/tokens';
import { headlines, partsWords } from '@almodeer/i18n';
import { PageHead, TilePage, useLook, useTilesInFrame } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { useAsk } from '../../shell/useAsk';
import { AsideTile } from '../AsideParts';
import { isAside } from '../aside';
import { DayProvider, useDayPage } from '../day';
import { useDay } from '../dayData';
import { firstGroup } from '../manager/layout';
import { OthersTile } from '../manager/Others';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay, useStandupWay } from '../Parts';
import { useRetrospective } from '../Retrospective';
import { spoken } from '../says';
import { Stands, useStands } from '../Stands';
import { AnnouncedTile, TalkTile, useMarks, useTalkRows } from '../Talk';
import { useToCheck } from '../toCheck';
import { AskTile, askerOf, useMineWords } from './Ask';
import { PastTile, WordTile } from './Lead';
import { askedAbout, dateOf, isMine, mineLead, ownMatter, shownNext, waitedFor, type MineLead } from './mine';
import { NextForYou, WaitsFor } from './Rest';

/**
 * Today for someone on the team: their own late work and how much waits behind it, and the one question it has. When
 * nothing of theirs is late, what they were asked about, or their next date, takes its place. Then how their work stands,
 * and what comes next.
 */
export function MineToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const day = useDay(projectId);
  if (!day.list || !day.work.data) return <NoDay name={m.nav.spaces.today} read={!day.list && day.read.isError ? day.read : day.work} />;
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <Morning />
      <TheDay />
      <Panels />
    </DayProvider>
  );
}

/** What the page says of itself: how many things need them, or how their work stands when nothing does. */
function useTitle(lead: MineLead): string {
  const { locale } = useLook();
  const { day, say: words, today, visit } = useDayPage();
  const say = useMineWords();
  const at = { locale, today };
  const n = visit.open.length;
  if (n) return partsWords(locale).needs(n);
  switch (lead.kind) {
    case 'past':
    case 'word':
    case 'aside':
      return words.tiles.clear;
    case 'next':
      return spoken(say.lines(say.lead.next, dateOf(day.work.data!, lead.next)));
    case 'first':
      return spoken(headlines.mine.first(at, { on: dateOf(day.work.data!, lead.next) }));
    default:
      return spoken(headlines.mine[lead.kind](at));
  }
}

function TheDay() {
  const { layout, m } = useLook();
  const { day, go, me, say: words, today, visit } = useDayPage();
  const say = useMineWords();
  const work = day.work.data!;
  const lead = mineLead(work, visit.shown);
  const about = askedAbout(lead);
  // Whatever else they were asked about stands with what leads, and is answered in the same place.
  const more = visit.shown.flatMap((matter) => (matter.kind === 'own' || matter.kind === 'asked' ? (work.commitments.find((c) => ownMatter([matter], c.taskId)) ?? []) : [])).filter((c) => !about.includes(c));
  const asks = [...about, ...more];
  const phone = layout === 'phone';
  useTilesInFrame({ name: m.nav.spaces.today });
  const ask = useAsk();
  const retrospective = useRetrospective();
  const stands = useStands({ commitments: work.commitments.filter((c) => isMine(work, c)), name: say.parts.commitments, open: { words: words.tiles.openCommitments, ...go({ href: PAGE_HREF.commitments }) } });
  const leading = lead.kind === 'aside' ? visit.shown.find((matter) => matter.key === lead.key) : undefined;
  const dark = lead.kind === 'past' || lead.kind === 'word' || leading !== undefined;
  // On a phone the dark tile has the way to the question, so its first action stands above the tab bar.
  const asking = asks.length > 0 && !(phone && dark);
  const taken = Number(dark) + Number(asking);
  const marks = useMarks();
  const announced = marks?.announcements ?? [];
  const said = useTalkRows(marks);
  const toCheck = useToCheck();
  const { own, stacked } = firstGroup(visit.shown.filter((matter) => isAside(matter) && matter !== leading), taken + Number(retrospective !== null) + Number(announced.length > 0), today);
  const first = taken + own.length + Number(stacked.length > 0);
  const comes = shownNext(work, asks).length > 0 || !!day.list!.comingUp?.length;
  const waits = waitedFor(work).length > 0;
  const second = (i: number): TileSize | undefined => (taken + i === 1 ? (dark ? 'beside' : 'half') : undefined);
  const date = words.day(today);
  const foot = [useSinceWay(), useStandupWay(), ...useOutWays()];
  return (
    <TilePage head={<PageHead on={today} title={useTitle(lead)} line={phone ? date : words.under(words.greet(new Date().getHours(), me), date)} onAsk={ask} />}>
      {announced.length ? <AnnouncedTile of={announced} /> : null}
      {lead.kind === 'past' ? <PastTile late={lead.late} asks={asks} /> : null}
      {lead.kind === 'word' ? <WordTile about={lead.about} asked={lead.asked} asks={asks} /> : null}
      {leading && isAside(leading) ? <AsideTile matter={leading} lead /> : null}
      {asking ? <AskTile of={asks} by={askerOf(work)} size={dark ? 'beside' : 'full'} named={!dark} /> : null}
      {own.map((matter, i) => (isAside(matter) ? <AsideTile key={matter.key} matter={matter} size={second(i)} /> : null))}
      {stacked.length ? <OthersTile matters={stacked} size={own.length ? undefined : second(0)} /> : null}
      <Stands of={stands} name={say.parts.stands} beside={null} first={first === 0} />
      {comes ? <NextForYou but={asks} size={waits ? 'lead' : 'full'} /> : null}
      {waits ? <WaitsFor size={comes ? 'beside' : 'full'} /> : null}
      {said.length || toCheck ? <TalkTile of={toCheck ? [...said, toCheck] : said} name={toCheck ? words.parts.spare : undefined} /> : null}
      {retrospective}
      <FootWays ways={foot} />
    </TilePage>
  );
}
