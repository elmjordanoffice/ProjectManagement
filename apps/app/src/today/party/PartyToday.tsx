import { useMemo } from 'react';
import { headlines, partsWords } from '@almodeer/i18n';
import { GroupHeading, PageHead, TilePage, useLook, useTilesInFrame } from '../../kit';
import { useAsk } from '../../shell/useAsk';
import { useSession } from '../../state/session';
import { isAside } from '../aside';
import { AsideTile } from '../AsideParts';
import { DayProvider, useDayPage } from '../day';
import { useDay, type Day } from '../dayData';
import { firstGroup } from '../manager/layout';
import { OthersTile } from '../manager/Others';
import { AskTile } from '../mine/Ask';
import { lastWord } from '../mine/mine';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay, useStandupWay } from '../Parts';
import { spoken } from '../says';
import { useToCheckWay } from '../toCheck';
import { Around, PapersTile, PeopleTile, useAround } from './Around';
import { DeliveryTile, hasMore, MoreTile, useDeliveries } from './Deliveries';
import { FirstTile, LateRow, NextTile, OursTile, PastTile, SaidTile, useAsker } from './Lead';
import { OwedTile } from './Owed';
import { askedOf, dayOf, onlyOwes, ownPiece, partyLead, sidesOf, whoToAsk, type AnswerMatter, type PartyLead } from './party';
import { ClauseCards, RightsTile } from './Rights';
import { ANY_DAY, PartyContext, useParty, usePartySides, usePartyWords, type PartySides } from './usePartyDay';

/**
 * Today for a client's or a vendor's representative: the delivery that waits for their answer, or what they owe next and
 * what it needs first; then what each side owes the other. Whose our work is, how late it is and when it is expected stay on
 * our side: the server never sends them, and no word or mark here lets on that there is more to know.
 */
export function PartyToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false });
  const reads = useParty(projectId);
  const day: Day = useMemo(() => ({ ...read, calendar: ANY_DAY }), [read]);
  const between = reads.between.data;
  const { org } = useSession();
  if (!day.list || !between) return <NoDay name={m.nav.spaces.today} read={!day.list ? day.read : reads.between} />;
  const sides: PartySides = { between, sides: sidesOf(between), reads, manager: whoToAsk(reads.people.data?.parties ?? []).find((p) => p.projectRole === 'manager') ?? null, us: org.name };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <Morning />
      <PartyContext value={sides}>
        <ClauseCards>
          <TheDay />
        </ClauseCards>
        <Panels />
      </PartyContext>
    </DayProvider>
  );
}

/** What the page says of itself: how many things need them, or their next date when nothing does. */
function useLeadSays(lead: PartyLead): string {
  const { locale } = useLook();
  const { say, today, visit } = useDayPage();
  const at = { locale, today };
  const n = visit.open.length;
  if (n) return partsWords(locale).needs(n);
  switch (lead.kind) {
    case 'first':
    case 'next':
      return spoken(headlines.client[lead.kind](at, { on: dayOf(lead.next, today) }));
    case 'done':
    case 'clear':
    case 'rest':
      return spoken(headlines.client[lead.kind](at));
    default:
      return say.tiles.clear;
  }
}

function TheDay() {
  const { layout, m } = useLook();
  const { go, me, say, today, visit } = useDayPage();
  const { between, reads, sides, us } = usePartySides();
  const party = usePartyWords();
  const by = useAsker();
  const phone = layout === 'phone';
  useTilesInFrame({ name: m.nav.spaces.today });
  const lead = partyLead(sides, today, visit.shown, visit.settled);
  const deliveries = useDeliveries(visit.shown.filter((matter): matter is AnswerMatter => matter.kind === 'answer'));
  const asked = askedOf(sides, visit.shown);
  // Late work of somebody else on their side is named on the dark tile, and only its own people are asked about it.
  const asks = [...(lead.kind === 'past' ? lead.late.filter((p) => lastWord(between, p) !== null) : []), ...asked].filter((p, i, all) => all.indexOf(p) === i);
  const leading = lead.kind === 'aside' ? visit.shown.find((matter) => matter.key === lead.key) : undefined;
  const dark = deliveries !== null || lead.kind === 'past' || lead.kind === 'ours' || leading !== undefined;
  // Beside a delivery the reader's own work is a row, or two buttons would be the page's action at once. On a phone the dark tile asks about it.
  const late = deliveries ? asks : [];
  const more = deliveries !== null && hasMore(deliveries, late.length);
  const asking = !deliveries && asks.length > 0 && !(phone && lead.kind === 'past');
  const next = !deliveries && (lead.kind === 'first' || lead.kind === 'next') ? lead.next : null;
  const ours = !deliveries && lead.kind === 'ours' ? lead.next : null;
  // Their review can't start yet: a day for it is given beside the days the contract allows, or beside what they last said.
  const give = ours && !asks.includes(ours) ? ours : null;
  const told = give && !between.terms.some((t) => t.term === 'answer' && t.days !== null) && lastWord(between, give) !== null;
  const { own, stacked } = firstGroup(visit.shown.filter((matter) => isAside(matter) && matter !== leading), Number(dark) + Number(more || asking || told) + Number(next !== null), today);
  const rights = between.terms.length > 0;
  const needs = next !== null && next.needs > 0;
  // What they last said is a line, too little to stand beside the dark tile: who to ask stands there, and the line under both.
  const around = useAround(reads);
  const nearby = told && layout === 'desktop' ? (around.people ? 'people' : around.papers ? 'papers' : null) : null;
  // What stands beside the first tile, when nothing else does: the days the contract gives them.
  const beside = dark && !more && !asking && !told;
  const first = dark || asking || next !== null || own.length > 0 || stacked.length > 0;
  const contract = rights ? <RightsTile size={beside && !own.length ? 'beside' : next && !needs && !asking ? 'half' : 'full'} give={give} /> : null;
  const stage = reads.project.data?.phase;
  const date = say.day(today);
  const foot = [useToCheckWay(), useSinceWay(), useStandupWay(), stage ? { words: party.stageIs(m.stages[stage]), ...go({ href: '/report/stages' }) } : null, ...useOutWays()];
  return (
    <TilePage head={<PageHead on={today} title={useLeadSays(lead)} line={phone ? date : say.under(say.greet(new Date().getHours(), me), date)} onAsk={useAsk()} />}>
      {deliveries ? (
        <>
          <DeliveryTile of={deliveries} alone={beside && !rights && !own.length && !stacked.length} />
          <MoreTile of={deliveries} more={late.length}>
            {late.map((p) => (
              <LateRow key={p.taskId} c={p} />
            ))}
          </MoreTile>
        </>
      ) : null}
      {!deliveries && lead.kind === 'past' ? <PastTile late={lead.late} asks={asks} /> : null}
      {leading && isAside(leading) ? <AsideTile matter={leading} lead /> : null}
      {ours ? <OursTile next={ours} leads={!asking} /> : null}
      {nearby === 'people' ? <PeopleTile reads={reads} size="beside" /> : nearby ? <PapersTile reads={reads} size="beside" /> : null}
      {told ? <SaidTile next={give} size="full" /> : null}
      {asking ? <AskTile of={asks.map(ownPiece)} by={by} size={dark ? 'beside' : 'full'} named={lead.kind !== 'past'} /> : null}
      {next ? <NextTile next={next} size={rights || needs ? 'half' : 'full'} /> : null}
      {next && needs ? <FirstTile next={next} size="half" /> : null}
      {own.map((matter, i) => (isAside(matter) ? <AsideTile key={matter.key} matter={matter} size={beside && !i ? 'beside' : undefined} /> : null))}
      {stacked.length ? <OthersTile matters={stacked} size={beside && !own.length ? 'beside' : undefined} /> : null}
      {first ? contract : null}
      {between.youOwe.length + between.youAreOwed.length && !onlyOwes(sides, next ?? ours) ? (
        <>
          {first ? <GroupHeading>{party.between(us)}</GroupHeading> : null}
          <OwedTile />
        </>
      ) : null}
      {first ? null : contract}
      <Around reads={reads} placed={nearby} />
      <FootWays ways={foot} />
    </TilePage>
  );
}
