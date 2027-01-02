import { useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { Finish } from '@almodeer/domain';
import { deliveredText, noDateText, slipDue, slipWords, type PlanHomeWords } from '@almodeer/i18n';
import { RoomLine, ShortSlip, SlipLine, Stones, Changes, useSlipList } from '../drawings';
import {
  Act,
  Acts,
  DatedRow,
  Facts,
  FootLinks,
  Go,
  GroupHeading,
  LeadLine,
  Lines,
  ListPanel,
  NotLoaded,
  NotSaved,
  PageHead,
  PageTiles,
  Row,
  Rows,
  Second,
  Tile,
  TileActs,
  TilePage,
  useLook,
  useTell,
  Words,
  type Way,
} from '../kit';
import type { CalendarRowView, DatesView } from '../living/data';
import { rowTitle, sourceWords } from '../living/words';
import type { PlanSnapshot } from '../plan/data';
import { useRefuseDrafts, useStartRegisters } from '../registers/data';
import type { PageItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { beginTry } from '../whatIf/store';
import { saidOn, type PlanReads } from './facts';
import { useLineInSight } from './inSight';
import type { ContractLine, PlanLine } from './line';
import type { Tried, Tries } from './tries';
import type { FirstAct, Stands } from './view';

export interface PlanViewProps {
  w: PlanHomeWords;
  plan: Pick<PlanSnapshot, 'today' | 'counts'>;
  contract: ContractLine;
  stands: Stands;
  finish: Finish | null;
  /** How many of the commitments owed to the client are still open. */
  owed: string | null;
  /** The order of go-live opens over the page. The others are pages. */
  act: { is: 'order'; onPress: () => void } | { is: Exclude<FirstAct, 'order'> } | null;
  /** The last of the open work, to be linked in one press to go-live, which no work leads to. */
  wait: { words: string; onPress: () => void; waiting: boolean } | null;
  /** A phase is linked to go-live, which no work leads to: such a link is ignored. */
  phaseBefore: boolean;
  /** The managers' alone, and nothing while there is no plan to change. */
  tries: Tries | null;
  /** The changes tried couldn't come. */
  failed: { error: unknown; retry: () => void } | null;
  dates: { view: DatesView | undefined; error: unknown; retry: () => void } | null;
  /** No register is started yet, or they were begun by hand and Deputy hasn't drafted them; and whether Deputy would. */
  start: { deputy: boolean; begun: boolean } | null;
  /** What waits in the whole of what the plan rests on: the gaps, the drafts and the changes proposed. */
  waits: readonly Way[];
  /** What of that couldn't come. */
  lost: readonly { name: string; error: unknown; retry: () => void }[];
  /** Every page of Plan the person may read, and those with a line of their own: the others stand in one of these. */
  pages: readonly PageItem[];
  lines: readonly PageItem[];
  reads: PlanReads;
  onMethod: (() => void) | null;
  moved: Way | null;
  children?: ReactNode;
}

const ACT_HREF: Record<Exclude<FirstAct, 'order'>, string> = { contract: '/plan/documents', facts: '/plan/documents/review', schedule: '/plan/schedule', task: '/plan/schedule?add=task', try: '/plan/what-if' };
/** What a plan that hasn't begun waits for, by its action. */
const FIRST = { contract: 'firstNone', facts: 'firstFacts', schedule: 'firstTasks' } as const satisfies Partial<Record<FirstAct, keyof PlanHomeWords['lead']>>;
const DATES_HREF = '/plan/contract?view=dates';
/** The most dates a tile holds before the rest are behind its arrow. */
const MOST = 5;
/** Up to this many pages stand in one tile. */
const FEW = 5;

/** Where a part stands on the page. */
type At = RefObject<ComponentRef<typeof View> | null>;

export function PlanView(props: PlanViewProps) {
  const { w, contract, stands, finish, tries, failed, dates, start, waits, lost, pages, lines, reads, moved, children } = props;
  const phone = useLook().layout === 'phone';
  const [chosen, setChosen] = useState<string | null>(null);
  const sight = useLineInSight(setChosen);
  const tried = tries?.changes.find(({ id }) => id === chosen) ?? null;
  const head = stands.head.is === 'pace' && tried ? { ...stands.head, tried: true } : stands.head;
  const due = contract.line?.milestones.at(-1)?.due ?? (finish?.key && finish.contract ? { on: finish.contract.date, off: finish.contract.off } : null);
  const table = !failed && tries && contract.line && tries.changes.length ? { line: contract.line, tries } : null;
  return (
    <>
      <TilePage
        // On a phone what waits in the whole of the plan stands in the head, and says what it is of.
        head={<PageHead title={w.title(head)} line={w.under({ due, plan: finish?.restToPlan?.on ?? null, title: head, days: !table }) || undefined} below={phone && waits.length ? <Waits ways={waits} /> : undefined} />}
      >
        <Lead {...props} tried={tried} at={sight.line} />
        {phone ? <OnPhone w={w} pages={pages} lines={lines} reads={reads} /> : null}
        {failed ? (
          <Tile size="full" name={w.changes.title}>
            <NotLoaded error={failed.error} onRetry={failed.retry} />
          </Tile>
        ) : table ? (
          <Trying w={w} {...table} tried={tried} at={sight.changes} onChoose={sight.onChoose} />
        ) : null}
        {dates ? <Dates today={reads.today} {...dates} silent={head.is === 'written'} /> : null}
        {!phone && lines.length > FEW ? <GroupHeading end={waits.length ? <Waits ways={waits} /> : undefined}>{w.rests.title}</GroupHeading> : null}
        {lost.map(({ name, error, retry }) => (
          <Tile key={name} size={lost.length > 1 ? 'half' : 'full'} name={name}>
            <NotLoaded error={error} onRetry={retry} />
          </Tile>
        ))}
        {start ? <Start {...start} /> : null}
        {phone ? null : <Rests w={w} pages={pages} lines={lines} reads={reads} />}
        {moved ? <FootLinks ways={[moved]} /> : null}
      </TilePage>
      {children}
    </>
  );
}

const Waits = ({ ways }: { ways: readonly Way[] }) => (
  <Acts>
    {ways.map(({ words, said, ...to }) => (
      <Act key={words} said={said} {...to}>
        {words}
      </Act>
    ))}
  </Acts>
);

/** When go-live lands against the contract, the page's one action, and the line the contract draws. */
function Lead({ w, contract: { line, others }, stands: { head, days, met, why }, finish, plan, owed, act, wait, phaseBefore, onMethod, tried, at }: PlanViewProps & { tried: Tried | null; at: At }) {
  const { locale, layout } = useLook();
  const manages = useManages();
  const [listed, setListed] = useState(false);
  const phone = layout === 'phone';
  // A plan without work, or without a go-live, says what it waits for in the place of a number.
  const begins = head.is === 'unlinked' ? (finish?.unlinked?.work ? w.lead.unlinked : w.lead.firstTasks) : act && act.is in FIRST ? w.lead[act.is === 'facts' && head.is === 'written' ? 'firstWritten' : FIRST[act.is as keyof typeof FIRST]] : null;
  const says = days
    ? w.against(days.n, days.basis, !!finish?.contract?.off)
    : head.is === 'done'
      ? w.wentLive(met)
      : head.is === 'delivered' && finish?.delivered
        ? { words: `${deliveredText(locale, finish.delivered)}.` }
        : begins
          ? { words: begins }
          : !finish?.key && (head.is === 'end' || head.is === 'none' || head.is === 'written')
            ? { words: manages ? w.line.noKey : w.line.noKeyReader }
            : null;
  const more = [why && (days || !says) ? noDateText(locale, why) : null, phaseBefore ? w.lead.phase : null, owed].filter((said) => said !== null);
  const list = line || others.length > 0;
  const go = act ? (
    <Go arrow {...(act.is === 'order' ? { onPress: act.onPress } : { href: ACT_HREF[act.is] })}>
      {w.act[act.is]}
    </Go>
  ) : null;
  const press = wait ? (
    <Second onPress={wait.onPress} waiting={wait.waiting}>
      {wait.words}
    </Second>
  ) : null;
  const ways =
    list || onMethod ? (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 22, rowGap: 6 }}>
        {list ? <Act onPress={() => setListed(true)}>{w.asList}</Act> : null}
        {onMethod ? <Act onPress={onMethod}>{w.sums}</Act> : null}
      </View>
    ) : null;
  return (
    <Tile tone="lead" size="full">
      {phone ? (
        <View style={{ alignItems: 'flex-start', gap: 12 }}>
          {says ? <LeadLine {...says} /> : null}
          {go}
          {press}
          {ways}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 32, rowGap: 14 }}>
          {says ? (
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 380 }}>
              <LeadLine {...says} />
            </View>
          ) : null}
          <View style={{ flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 22, rowGap: 10 }}>
            {ways}
            {press}
            {go}
          </View>
        </View>
      )}
      {line ? (
        <View ref={at} style={{ marginTop: phone ? 20 : 26 }}>
          <SlipLine {...line} tried={tried} onList={() => setListed(true)} />
          {phone && line.milestones.some(({ apart }) => apart) ? (
            <View style={{ marginTop: 18 }}>
              <RoomLine {...line} tried={tried} />
            </View>
          ) : null}
        </View>
      ) : null}
      {more.length ? (
        <View style={{ marginTop: 18, gap: 4 }}>
          {more.map((said) => (
            <Words key={said} tone="mute">
              {said}
            </Words>
          ))}
        </View>
      ) : null}
      {list ? <AsList w={w} today={plan.today} line={line} others={others} tried={tried} open={listed} onClose={() => setListed(false)} /> : null}
    </Tile>
  );
}

interface ListProps {
  w: PlanHomeWords;
  today: string;
  others: ContractLine['others'];
  open: boolean;
  onClose: () => void;
}

/** Every date the line holds as a list, then those the contract gives after go-live. */
function AsList({ line, tried, ...rest }: ListProps & { line: PlanLine | null; tried: Tried | null }) {
  return line ? <LineList {...rest} line={line} tried={tried} /> : <DueList {...rest} />;
}

function LineList({ w, others, line, tried, open, onClose }: ListProps & { line: PlanLine; tried: Tried | null }) {
  const { groups, ...said } = useSlipList({ ...line, tried });
  const after = useAfter(w, line.today, others);
  return <ListPanel {...said} open={open} onClose={onClose} groups={after ? [...groups, { ...after, title: w.after }] : groups} />;
}

function DueList({ w, today, others, open, onClose }: ListProps) {
  const { locale } = useLook();
  const after = useAfter(w, today, others);
  return <ListPanel open={open} onClose={onClose} title={slipWords(locale).list.title} groups={after ? [after] : []} />;
}

function useAfter(w: PlanHomeWords, today: string, others: ContractLine['others']) {
  if (!others.length) return null;
  const at = { ...w.at, today };
  return { id: 'after', items: others.map(({ id, name, due, metOn, done }) => ({ id, name, note: null, end: slipDue(at, metOn ? { on: metOn } : due, true), ...(done ? { state: 'done' as const } : {}) })) };
}

/** The changes tried, or what a first one would do. Choosing one bends the line over them, and nothing in the plan changes. */
function Trying({ w, line, tries, tried, at, onChoose }: { w: PlanHomeWords; line: PlanLine; tries: Tries; tried: Tried | null; at: At; onChoose: (id: string | null) => void }) {
  const { layout } = useLook();
  const { project } = useSession();
  const router = useRouter();
  const phone = layout === 'phone';
  const kept = tries.is === 'kept';
  // On a phone it stands under the change's own row; under the columns it says which of them it is about.
  const under = tried ? (
    <View style={{ gap: 4, alignItems: 'flex-start', paddingTop: phone ? 6 : 14 }}>
      {phone ? null : <Words weight="600">{tried.words}</Words>}
      {tried.does ? (
        <Words as={phone ? 'note' : 'body'} tone="mute">
          {tried.does}
        </Words>
      ) : null}
      {'href' in tried.to ? (
        <Act href={tried.to.href} said={w.openThis(tried.words)}>
          {w.changes.open}
        </Act>
      ) : (
        <Act onPress={() => 'begin' in tried.to && router.push(beginTry(project!.id, tried.to.begin) as Href)}>{w.changes.tryThis}</Act>
      )}
    </View>
  ) : null;
  return (
    <Tile size="full" name={kept ? w.changes.title : w.changes.ideas} under={kept ? w.changes.hint : w.changes.ideasHint} open={{ href: '/plan/what-if', words: w.changes.openAll }}>
      {phone ? (
        <View style={{ marginTop: 10 }}>
          <ShortSlip {...line} tried={tried} changes={tries.changes} />
        </View>
      ) : null}
      <View ref={at} style={{ marginTop: 10 }}>
        <Changes {...line} changes={tries.changes} chosen={tried?.id ?? null} onChoose={onChoose} label={kept ? undefined : w.changes.ideas} under={phone ? under : undefined} />
      </View>
      {phone ? null : under}
    </Tile>
  );
}

/** The contract's dates that have passed with nothing said of them, then those that come up. */
function Dates({ today, view, error, retry, silent }: NonNullable<PlanViewProps['dates']> & { today: string; /** The page's title has the contract's date and says that it isn't confirmed: with nothing else to come there is no more to say. */ silent: boolean }) {
  const { m } = useLook();
  const open = { href: DATES_HREF, words: m.today.comingUpSeeAll };
  if (!view)
    return error ? (
      <Tile size="full" name={m.today.comingUpTitle} open={open}>
        <NotLoaded error={error} onRetry={retry} />
      </Tile>
    ) : null;
  const passed = view.groups.passed.slice(0, MOST);
  const next = view.groups.coming_up.slice(0, MOST);
  if (silent && !passed.length && !next.length) return null;
  return (
    <>
      {passed.length ? (
        <Tile size="half" name={m.dates.passed} open={{ ...open, said: `${m.dates.passed}. ${open.words}` }}>
          <DateRows label={m.dates.passed} today={today} rows={passed} />
        </Tile>
      ) : null}
      <Tile size={passed.length ? 'half' : 'full'} name={m.today.comingUpTitle} open={open}>
        {next.length ? <DateRows label={m.today.comingUpTitle} today={today} rows={next} /> : <Words tone="mute">{m.today.comingUpNone}</Words>}
      </Tile>
    </>
  );
}

function DateRows({ label, today, rows }: { label: string; today: string; rows: readonly CalendarRowView[] }) {
  const { locale, m } = useLook();
  const days = rows.map(({ occurrence }) => (occurrence?.candidates && occurrence.candidates.length > 1 ? [...occurrence.candidates].map(({ date }) => date).sort() : occurrence?.on ? [occurrence.on] : []));
  return (
    <Rows label={label}>
      {rows.map((row, i) => (
        <DatedRow
          key={`${row.label}-${days[i]!.join()}-${i}`}
          when={days[i]!.length ? { on: days[i]![0]!, or: days[i]![1] ?? null } : null}
          two={days.some((of) => of.length > 1)}
          today={today}
          name={rowTitle(m, row)}
          note={<Facts of={[sourceWords(locale, m, row.sourceLabel), row.linkState === 'changed' ? <Words key="changed" as="note" weight="600">{m.dates.checkAgain}</Words> : null, row.issueIds.length ? <Words key="issue" as="note" weight="600">{m.dates.openIssue}</Words> : null]} />}
          open={{ href: DATES_HREF }}
        />
      ))}
    </Rows>
  );
}

/** What starting the registers does, and the press that does it. Where they were begun by hand Deputy's drafts can be turned down too. */
function Start({ deputy, begun }: { deputy: boolean; begun: boolean }) {
  const { locale, m } = useLook();
  const { project } = useSession();
  const tell = useTell();
  const d = m.drafting;
  const start = useStartRegisters((result) => tell(result.deputy ? d.startedDeputy : d.started));
  const refuse = useRefuseDrafts();
  return (
    <Tile size="full" name={begun ? d.offer.title : d.startTitle}>
      <Words style={{ maxWidth: 640 }}>{begun ? d.offer.body : deputy ? d.startBody : d.startBodyNoDeputy}</Words>
      <TileActs>
        <Second waiting={start.isPending} onPress={() => project && start.mutate({ projectId: project.id, language: locale })}>
          {begun ? d.offer.yes : d.start}
        </Second>
        {begun ? <Act onPress={() => project && refuse.mutate(project.id)}>{d.offer.no}</Act> : null}
      </TileActs>
      {start.error ? <NotSaved error={start.error} /> : refuse.error ? <NotSaved error={refuse.error} /> : null}
    </Tile>
  );
}

interface RestsProps {
  w: PlanHomeWords;
  pages: readonly PageItem[];
  lines: readonly PageItem[];
  reads: PlanReads;
}

/** The pages of Plan on a phone, right after what leads its home, each with the one thing to know about it and the way to the view that says it. */
function OnPhone({ w, pages, lines, reads }: RestsProps) {
  const { m } = useLook();
  return (
    <PageTiles
      label={w.rests.title}
      pages={lines.map((line) => {
        const said = saidOn(line, pages, reads)[0];
        return { key: line.key, name: line.label(m), href: said?.href ?? line.href, fact: said ? w.fact(said.fact) : (holds(w)[line.key] ?? null), needs: said?.needs };
      })}
    />
  );
}

const holds = (w: PlanHomeWords): Partial<Record<string, string>> => w.rests.holds;

/** The pages of Plan in the menu's order, in two columns where they are many, each with what there is to know about it. */
function Rests({ w, pages, lines, reads }: RestsProps) {
  const { m } = useLook();
  const list = (of: readonly PageItem[]) => (
    <Rows label={w.rests.title}>
      {of.map((line) => {
        const all = saidOn(line, pages, reads);
        const stones = all.find((said) => said.stones)?.stones;
        return (
          <Row
            key={line.key}
            name={<Words weight="600">{line.label(m)}</Words>}
            note={
              all.length ? (
                <Lines
                  of={[
                    ...all.map(({ fact, needs }) => (
                      <Words key={fact.is} as="note" tone={needs ? 'ink' : 'mute'}>
                        {w.fact(fact)}
                      </Words>
                    )),
                    stones ? (
                      <View key="stones" style={{ paddingTop: 6 }}>
                        <Stones of={stones} />
                      </View>
                    ) : null,
                  ]}
                />
              ) : undefined
            }
            open={{ href: line.href }}
          />
        );
      })}
    </Rows>
  );
  if (lines.length <= FEW)
    return (
      <Tile size="full" name={w.rests.title}>
        {list(lines)}
      </Tile>
    );
  const half = Math.ceil(lines.length / 2);
  return [lines.slice(0, half), lines.slice(half)].map((of) => (
    <Tile key={of[0]!.key} size="half">
      {list(of)}
    </Tile>
  ));
}

/** For whoever reads no Schedule: the one sentence that is theirs, then their pages. */
export function Reader({ said, ...of }: RestsProps & { said: string | null }) {
  const phone = useLook().layout === 'phone';
  return (
    <TilePage head={<PageHead title={of.w.title({ is: 'plain' })} />}>
      {said ? (
        <Tile tone="lead" size="full">
          <View testID="space-sentence">
            <LeadLine words={said} />
          </View>
        </Tile>
      ) : null}
      {phone ? <OnPhone {...of} /> : <Rests {...of} />}
    </TilePage>
  );
}
