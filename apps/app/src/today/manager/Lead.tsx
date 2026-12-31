import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import { headlines, outgoingPageWords } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Done, Go, LeadFoot, LeadLine, Loading, NotLoaded, NotSaved, Second, Third, Tile, TileActs, useLook, usePage, Words } from '../../kit';
import { heardAs } from '../../kit/Heard';
import { Target } from '../../kit/Target';
import { useTRPC } from '../../lib/trpc';
import { useDeliveries } from '../../living/data';
import { useReadableContract } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/navOrder';
import { AsideTile } from '../AsideParts';
import { isAside } from '../aside';
import type { DateMet } from '../chain';
import { useDayPage, useSays } from '../day';
import { spoken } from '../says';
import { LateTile } from './Late';
import { paymentOf, type Lead } from './leading';
import { factsByKind } from './ready';

/** The page's one dark tile: what matters most today, and the one thing to do about it. */
export function LeadTile({ lead, matter }: { lead: Lead; matter: Matter | undefined }) {
  if (matter?.kind === 'chain' || matter?.kind === 'late') return <LateTile matter={matter} lead />;
  if (matter && isAside(matter)) return <AsideTile matter={matter} lead />;
  if (lead.kind === 'facts') return <FactsLead count={lead.count} />;
  if (lead.kind === 'met') return <MetTile met={lead.met} />;
  return lead.kind === 'plan' ? <PlanTile /> : <ContractTile />;
}

/** What was read in the contract, by kind, for whoever hasn't checked it yet. */
function FactsLead({ count }: { count: number }) {
  const { layout } = useLook();
  const { go, say } = useDayPage();
  const contract = useReadableContract();
  const wide = layout === 'phone';
  const kinds = <Kinds />;
  const foot = (
    <LeadFoot>
      <Go arrow {...go({ href: `${PAGE_HREF.documents}/review` })} wide={wide}>
        {say.facts.first}
      </Go>
      {contract ? (
        <Second {...go({ href: `${PAGE_HREF.documents}/${contract.id}` })} wide={wide}>
          {say.facts.contract}
        </Second>
      ) : null}
    </LeadFoot>
  );
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...say.factsToCheck(count)} />
      <Words tone="mute" style={{ marginTop: 10 }}>
        {say.facts.note}
      </Words>
      {/* On a phone the action would fall under the tab bar after them. */}
      {wide ? foot : kinds}
      {wide ? kinds : foot}
    </Tile>
  );
}

/** The same where something late comes first: a tile among the others. */
export function FactsTile({ matter, size }: { matter: Extract<Matter, { kind: 'facts' }>; size?: TileSize }) {
  const { acts, go, say, visit } = useDayPage();
  const name = spoken(useSays()(matter));
  const { did, busy, error } = visit.of(matter.key);
  return (
    <Tile name={name} size={size}>
      <Words tone="mute">{say.facts.note}</Words>
      <Kinds />
      {error ? <NotSaved error={error} /> : null}
      <TileActs>
        {did ? (
          <Done {...did} landing={matter.key} />
        ) : (
          <>
            <Second {...go({ href: `${PAGE_HREF.documents}/review` })}>{say.facts.first}</Second>
            <Third landing={matter.key} onPress={() => (busy ? undefined : void visit.act(matter.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(matter.parts) })))}>
              {say.notNow.act}
            </Third>
          </>
        )}
      </TileActs>
    </Tile>
  );
}

function Kinds() {
  const { scale } = useLook();
  const { width } = usePage();
  const { projectId, say, go } = useDayPage();
  const trpc = useTRPC();
  const read = useQuery(trpc.reading.items.queryOptions({ projectId }));
  if (read.isError) return <NotLoaded error={read.error} onRetry={() => void read.refetch()} />;
  if (!read.data) return <Loading blocks={[{ kind: 'rows', count: 2 }]} />;
  // By the room their letters leave: a kind never runs into the next.
  const beside = width / scale >= 480 ? 3 : width / scale >= 240 ? 2 : 1;
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, rowGap: 4 }}>
      {factsByKind(read.data).map(({ kind, count }) => {
        const heard = heardAs(say.toCheck(say.facts.kinds[kind], count));
        return (
          <View key={kind} role="listitem" style={{ width: `${100 / beside}%`, paddingEnd: 12 }}>
            <Target to={go({ href: `${PAGE_HREF.documents}/review` })} aria-label={heard.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
              {heard.words}
              <Words weight="600" figures hidden={heard.hidden}>
                {String(count)}
              </Words>
              <Words as="note" tone="mute" hidden={heard.hidden} style={{ flexShrink: 1 }}>
                {say.facts.kinds[kind]}
              </Words>
            </Target>
          </View>
        );
      })}
    </View>
  );
}

/** A contract date met in the last days, whose work it was, and what it allows. */
function MetTile({ met }: { met: DateMet }) {
  const { layout, locale } = useLook();
  const { say, go, me, openTask, pm } = useDayPage();
  const deliveries = useDeliveries().data;
  // The project manager prepares it: its own request, or where that is begun, the milestone's own panel beside the acceptance.
  const payment = pm ? paymentOf(met.taskId, deliveries) : null;
  const begin = payment !== null && 'begin' in payment;
  const wide = layout === 'phone';
  const people = met.late.flatMap(({ who }) => (who.name ? [who] : [])).filter((who, i, all) => all.findIndex((one) => one.name === who.name) === i);
  const others = people.filter((who) => who.name !== me);
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...say.dateMet(met.early)} />
      <Words weight="600" record="longer" style={{ marginTop: 14 }}>
        {met.name}
      </Words>
      {begin && payment.sum ? <Words tone="mute" style={{ marginBottom: 6 }}>{outgoingPageWords(locale).note.two.title}</Words> : null}
      <LeadFoot behind={others.length ? { people: others, words: say.workOf(others.map((who) => who.name)) } : undefined}>
        {payment ? (
          <Go arrow {...('draft' in payment ? go({ href: `${PAGE_HREF.documents}/outgoing/${payment.draft}` }) : openTask(met.taskId))} wide={wide}>
            {say.met.request}
          </Go>
        ) : null}
        {begin ? null : (
          <Second {...openTask(met.taskId)} wide={wide}>
            {say.met.acceptance}
          </Second>
        )}
      </LeadFoot>
    </Tile>
  );
}

/** A project with nothing to read yet. */
function ContractTile() {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  return <FirstTile words={spoken(headlines.today.contract({ locale, today }))} note={say.contract.note} go={say.contract.add} href={`${PAGE_HREF.documents}?add=1`} />;
}

/** A project whose contract is here, and nothing planned from it yet. */
function PlanTile() {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  return <FirstTile words={spoken(headlines.today.plan({ locale, today }))} note={say.plan.note} go={say.plan.open} href={PAGE_HREF.schedule} />;
}

/** What a project needs before anything can need the person. */
function FirstTile({ words, note, go: opens, href }: { words: string; note: string; go: string; href: string }) {
  const { layout } = useLook();
  const { go } = useDayPage();
  return (
    <Tile tone="lead" size="full">
      <LeadLine words={words} />
      <Words tone="mute" style={{ marginTop: 8 }}>
        {note}
      </Words>
      <LeadFoot>
        <Go arrow {...go({ href })} wide={layout === 'phone'}>
          {opens}
        </Go>
      </LeadFoot>
    </Tile>
  );
}
