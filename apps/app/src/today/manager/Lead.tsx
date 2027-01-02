import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import { headlines, outgoingPageWords } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Done, Facts, Go, LeadFoot, LeadLine, Loading, NotLoaded, NotSaved, Second, Third, Tile, TileActs, useLook, usePage, Words } from '../../kit';
import { heardAs } from '../../kit/Heard';
import { Target } from '../../kit/Target';
import { useTRPC } from '../../lib/trpc';
import { useDeliveries } from '../../living/data';
import { useReadableContract } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/navOrder';
import type { DateMet } from '../chain';
import { useDayPage, useSays } from '../day';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';
import { spoken } from '../says';
import { acceptanceOf, paymentOf, type Opening } from './leading';
import { factsByKind } from './ready';

/** What the page says where nothing waits to be done: the contract date that was just met, or what the project needs first. `dark`: nothing else has the page's dark tile. */
export function OpeningTile({ of, dark }: { of: Opening; dark: boolean }) {
  if (of.kind === 'met') return <MetTile met={of.met} dark={dark} />;
  return of.kind === 'plan' ? <PlanTile dark={dark} /> : <ContractTile dark={dark} />;
}

export type FactsMatter = Extract<Matter, { kind: 'facts' }>;

/** What was read in the contract, by kind, for whoever hasn't checked it yet. */
export function FactsLead({ matter }: { matter: FactsMatter }) {
  const { layout } = useLook();
  const { acts, go, say, visit } = useDayPage();
  const contract = useReadableContract();
  const { busy, error } = visit.of(matter.key);
  const leave = leaving(matter, { acts, say });
  const wide = layout === 'phone';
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
      {leave ? <Third onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does))}>{leave.words}</Third> : null}
    </LeadFoot>
  );
  return (
    <Tile tone="lead" size="lead">
      <HandSays>
        <LeadLine {...say.factsToCheck(matter.count)} />
        <Words tone="mute" style={{ marginTop: 10 }}>
          {say.facts.note}
        </Words>
        {wide ? <KindsSaid /> : null}
      </HandSays>
      {wide ? null : <Kinds />}
      {error ? <NotSaved error={error} /> : null}
      {foot}
      <HandEnds />
    </Tile>
  );
}

/** The same where something late comes first: a tile among the others. */
export function FactsTile({ matter, size }: { matter: FactsMatter; size?: TileSize }) {
  const { acts, go, say, visit } = useDayPage();
  const name = spoken(useSays()(matter));
  const { did, busy, error } = visit.of(matter.key);
  const leave = leaving(matter, { acts, say });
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
            {leave ? (
              <Third landing={matter.key} onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does))}>
                {leave.words}
              </Third>
            ) : null}
          </>
        )}
      </TileActs>
    </Tile>
  );
}

const useKinds = () => useQuery(useTRPC().reading.items.queryOptions({ projectId: useDayPage().projectId }));

/** The kinds in one run of words, where the thing in hand has no more room: each leads where the tile's own action does. */
function KindsSaid() {
  const { letters } = useLook();
  const { say } = useDayPage();
  const { data, isError } = useKinds();
  // Their line has its room before they come, so what there is to do stays where it is.
  if (!data) return isError ? null : <View style={{ marginTop: 14, height: letters('note').lineHeight }} />;
  return (
    <View style={{ marginTop: 14 }}>
      <Facts
        of={factsByKind(data).map(({ kind, count }) => {
          const { figure, words } = say.factsOf(kind, count);
          return figure ? (
            <Words key={kind} as="note" tone="mute" piece>
              <Words weight="600" tone="ink" figures>
                {figure}
              </Words>{' '}
              {words}
            </Words>
          ) : (
            <Words key={kind} as="note" weight="600" piece>
              {words}
            </Words>
          );
        })}
      />
    </View>
  );
}

function Kinds() {
  const { scale } = useLook();
  const { width } = usePage();
  const { say, go } = useDayPage();
  const read = useKinds();
  if (read.isError) return <NotLoaded error={read.error} onRetry={() => void read.refetch()} />;
  if (!read.data) return <Loading blocks={[{ kind: 'rows', count: 2 }]} />;
  // By the room their letters leave: a kind never runs into the next.
  const beside = width / scale >= 480 ? 3 : width / scale >= 240 ? 2 : 1;
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, rowGap: 4 }}>
      {factsByKind(read.data).map(({ kind, count }) => {
        const { figure, words, heard: said } = say.factsOf(kind, count);
        const heard = heardAs(said);
        return (
          <View key={kind} role="listitem" style={{ width: `${100 / beside}%`, paddingEnd: 12 }}>
            <Target to={go({ href: `${PAGE_HREF.documents}/review` })} aria-label={heard.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
              {heard.words}
              {figure ? (
                <Words weight="600" figures hidden={heard.hidden}>
                  {figure}
                </Words>
              ) : null}
              <Words as="note" weight={figure ? undefined : '600'} tone={figure ? 'mute' : 'ink'} hidden={heard.hidden} style={{ flexShrink: 1 }}>
                {words}
              </Words>
            </Target>
          </View>
        );
      })}
    </View>
  );
}

/** A contract date met in the last days, whose work it was, and what it allows. */
function MetTile({ met, dark }: { met: DateMet; dark: boolean }) {
  const { layout, locale } = useLook();
  const { say, go, me, openTask, pm } = useDayPage();
  const deliveries = useDeliveries().data;
  // The project manager prepares it: its own request, or where that is begun, the milestone's own panel, which holds the acceptance too.
  const payment = pm ? paymentOf(met.taskId, deliveries) : null;
  const begin = payment !== null && 'begin' in payment;
  const wide = layout === 'phone';
  const people = met.late.flatMap(({ who }) => (who.name ? [who] : [])).filter((who, i, all) => all.findIndex((one) => one.name === who.name) === i);
  const others = people.filter((who) => who.name !== me);
  const Main = dark ? Go : Second;
  return (
    <Tile tone={dark ? 'lead' : 'plain'} size={dark ? 'lead' : 'full'}>
      <LeadLine {...say.dateMet(met.early)} />
      <Words weight="600" record="longer" style={{ marginTop: 14 }}>
        {met.name}
      </Words>
      {begin && payment.sum ? <Words tone="mute" style={{ marginBottom: 6 }}>{outgoingPageWords(locale).note.two.title}</Words> : null}
      <LeadFoot behind={others.length ? { people: others, words: say.workOf(others.map((who) => who.name)) } : undefined}>
        {payment ? (
          <Main {...(dark ? { arrow: true } : null)} {...('draft' in payment ? go({ href: `${PAGE_HREF.documents}/outgoing/${payment.draft}` }) : openTask(met.taskId))} wide={wide}>
            {say.met.request}
          </Main>
        ) : null}
        {begin ? null : (
          <Second {...openTask(met.taskId)} wide={wide}>
            {acceptanceOf(met.taskId, deliveries) ? say.met.acceptance : say.met.milestone}
          </Second>
        )}
      </LeadFoot>
    </Tile>
  );
}

/** A project with nothing to read yet. */
function ContractTile({ dark }: { dark: boolean }) {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  return <FirstTile dark={dark} words={spoken(headlines.today.contract({ locale, today }))} note={say.contract.note} go={say.contract.add} href={`${PAGE_HREF.documents}?add=1`} />;
}

/** A project whose contract is here, and nothing planned from it yet. */
function PlanTile({ dark }: { dark: boolean }) {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  return <FirstTile dark={dark} words={spoken(headlines.today.plan({ locale, today }))} note={say.plan.note} go={say.plan.open} href={PAGE_HREF.schedule} />;
}

/** What a project needs before anything can need the person. */
function FirstTile({ dark, words, note, go: opens, href }: { dark: boolean; words: string; note: string; go: string; href: string }) {
  const { layout } = useLook();
  const { go } = useDayPage();
  const Main = dark ? Go : Second;
  return (
    <Tile tone={dark ? 'lead' : 'plain'} size="full">
      <LeadLine words={words} />
      <Words tone="mute" style={{ marginTop: 8 }}>
        {note}
      </Words>
      <LeadFoot>
        <Main {...(dark ? { arrow: true } : null)} {...go({ href })} wide={layout === 'phone'}>
          {opens}
        </Main>
      </LeadFoot>
    </Tile>
  );
}
