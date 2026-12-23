import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { headlines } from '@almodeer/i18n';
import type { Matter } from '@almodeer/domain';
import { Chain, Countdown, Stones } from '../../drawings';
import { Act, Acts, Go, LargeThing, Loading, NotLoaded, useLook, usePage, Words, type Headline } from '../../kit';
import { Target } from '../../kit/Target';
import { useTRPC } from '../../lib/trpc';
import { useOutgoing } from '../../living/data';
import { useReadableContract } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/navOrder';
import { AsideActs, AsideBody } from '../AsideParts';
import { isAside } from '../aside';
import type { DateMet } from '../chain';
import { useDayPage, useSays } from '../day';
import { spoken } from '../says';
import { AskForDate, LateWork } from './Late';
import type { Lead } from './leading';
import { factsByKind, nextInContract } from './ready';

/** The words of what the page opens with. */
export function useLeadSays(): (lead: Lead) => Headline {
  const { locale } = useLook();
  const { today, visit } = useDayPage();
  const says = useSays();
  const at = { locale, today };
  return (lead) => {
    switch (lead.kind) {
      case 'due':
        return headlines.today.due(at, { n: lead.days });
      case 'met':
        return headlines.today.met(at, { early: lead.met.early });
      case 'contract':
        return headlines.today.contract(at);
      case 'open':
        return headlines.today.open(at, { n: lead.n });
      case 'clear':
        return headlines.today.clear(at);
      default:
        return says(visit.shown.find((m) => m.key === lead.key)!);
    }
  };
}

/** The page's one large true thing: said, drawn, and what can be done about it. */
export function LeadPart({ lead }: { lead: Lead }) {
  const { layout, rtl } = useLook();
  const { visit } = useDayPage();
  const says = useLeadSays()(lead);
  const matter = 'key' in lead ? visit.shown.find((m) => m.key === lead.key) : undefined;
  const phone = layout === 'phone';
  const late = lead.kind === 'chain' || lead.kind === 'late' || lead.kind === 'aside';
  const acts = <LeadActs lead={lead} matter={matter} />;
  return (
    <>
      <LargeThing says={says} />
      {lead.kind === 'contract' ? null : (
        <View style={{ marginTop: phone ? 28 : late ? (rtl ? 10 : 18) : 40 }}>
          <LeadDrawing lead={lead} matter={matter} />
        </View>
      )}
      <View style={{ marginTop: phone ? 24 : late ? 28 : 32 }}>{acts}</View>
    </>
  );
}

/** What the lead rests on, drawn. */
export function LeadDrawing({ lead, matter }: { lead: Lead; matter: Matter | undefined }) {
  if (matter?.kind === 'chain' || matter?.kind === 'late') return <LateWork matter={matter} />;
  if (matter && isAside(matter)) return <AsideBody matter={matter} lead />;
  if (lead.kind === 'facts') return <Facts />;
  if (lead.kind === 'met') return <Met met={lead.met} />;
  return <ToDate lead={lead} />;
}

export function LeadActs({ lead, matter }: { lead: Lead; matter: Matter | undefined }) {
  const { say, go } = useDayPage();
  const contract = useReadableContract();
  if (matter?.kind === 'chain' || matter?.kind === 'late') return <AskForDate matter={matter} />;
  if (matter && isAside(matter)) return <AsideActs matter={matter} lead />;
  if (lead.kind === 'met') return <MetActs met={lead.met} />;
  if (lead.kind === 'facts') {
    return (
      <First words={say.facts.first} to={`${PAGE_HREF.documents}/review`} note={say.facts.note}>
        {contract ? <Act {...go({ href: `${PAGE_HREF.documents}/${contract.id}` })}>{say.facts.contract}</Act> : null}
      </First>
    );
  }
  return lead.kind === 'contract' ? <First words={say.contract.add} to={`${PAGE_HREF.documents}?add=1`} note={say.contract.note} /> : null;
}

/** The one action, what stands beside it, and a line on why. */
function First({ words, to, note, children }: { words: string; to: string; note?: string; children?: ReactNode }) {
  const { layout } = useLook();
  const { go } = useDayPage();
  const phone = layout === 'phone';
  const button = (
    <Go {...go({ href: to })} wide={phone}>
      {words}
    </Go>
  );
  const line = note ? (
    <Words as="note" tone="mute">
      {note}
    </Words>
  ) : null;
  return phone ? (
    <View style={{ gap: 8 }}>
      {button}
      {children ? <Acts>{children}</Acts> : null}
      {line}
    </View>
  ) : (
    <Acts>
      {button}
      {children}
      {line}
    </Acts>
  );
}

/** A tick a day to the next day that matters: the one an answer is needed by, or the contract's next date and where the Schedule has it. */
function ToDate({ lead }: { lead: Lead }) {
  const { day, say, today, visit } = useDayPage();
  const says = useSays();
  const { calendar, plan, work } = day;
  const failed = [plan, work].find((read) => read.isError && !read.data);
  if (failed) return <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!calendar || !work.data) return <Loading blocks={[{ kind: 'drawing', height: 120 }]} />;
  if (lead.kind === 'due') {
    const due = visit.shown.find((m) => m.on === lead.on);
    return <Countdown today={today} until={lead.on} calendar={calendar} notes={due ? [{ on: lead.on, words: spoken(says(due)) }] : []} />;
  }
  const next = nextInContract(work.data.commitments, today);
  return next ? (
    <Countdown today={today} until={next.due} calendar={calendar} notes={[...(next.finish < next.due && next.finish >= today ? [{ on: next.finish, words: say.inSchedule(next.name) }] : []), { on: next.due, words: next.finish < next.due ? say.clear.contract : say.fill(say.clear.named, { name: say.person(next.name) }) }]} />
  ) : null;
}

/** The late work resolved: the same people in the same places, and the days left before the contract's date. */
function Met({ met }: { met: DateMet }) {
  const { today } = useDayPage();
  return <Chain today={today} late={met.late} then={met.then} waiting={met.waiting} onList={() => undefined} />;
}

function MetActs({ met }: { met: DateMet }) {
  const { say, openTask, pm } = useDayPage();
  const outgoing = useOutgoing('outgoing', pm);
  const request = outgoing.data?.find((d) => d.kind === 'payment_request' && d.status === 'draft');
  const read = <Act {...openTask(met.taskId)}>{say.met.acceptance}</Act>;
  return request ? (
    <First words={say.met.request} to={`${PAGE_HREF.documents}/outgoing/${request.id}`}>
      {read}
    </First>
  ) : (
    read
  );
}

/** What was read in the contract, by kind, a stone for each fact nobody has checked yet. */
function Facts() {
  const { layout } = useLook();
  const { width } = usePage();
  const { projectId, say, go } = useDayPage();
  const trpc = useTRPC();
  const read = useQuery(trpc.reading.items.queryOptions({ projectId }));
  if (read.isError) return <NotLoaded error={read.error} onRetry={() => void read.refetch()} />;
  if (!read.data) return <Loading blocks={[{ kind: 'drawing', height: 140 }]} />;
  const kinds = factsByKind(read.data);
  const beside = layout === 'phone' ? 2 : width >= 900 ? 4 : 3;
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: layout === 'phone' ? 24 : 32 }}>
      {kinds.map(({ kind, count }) => (
        <View key={kind} role="listitem" style={{ width: `${100 / beside}%`, paddingEnd: 24 }}>
          <Target to={go({ href: `${PAGE_HREF.documents}/review` })} aria-label={`${say.facts.kinds[kind]}: ${say.toCheck(count)}`} style={{ gap: 10, minHeight: 44 }}>
            <Words as="note" weight="600">
              {say.facts.kinds[kind]}{' '}
              <Words as="note" tone="mute" figures>
                {String(count)}
              </Words>
            </Words>
            <Stones of={Array.from({ length: count }, () => 'open' as const)} />
          </Target>
        </View>
      ))}
    </View>
  );
}
