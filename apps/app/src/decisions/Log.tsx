import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { calendarDaysBetween } from '@almodeer/domain';
import type { DecisionPageWords, HeadlineAt, Locale } from '@almodeer/i18n';
import { calendarOf } from '../commitments/page/useSayWhen';
import { Countdown, Face } from '../drawings';
import { Act, Acts, Band, Col, Cols, DatedRow, Facts, Filter, Go, Heading, LargeThing, Lines, Nothing, Row, Rows, Tool, useLook, usePage, Words } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import type { DecisionItem, DecisionLog } from '../money/data';
import { optionLabel, questionOf } from '../money/decisionWords';
import { usePlan } from '../plan/data';
import { ExportPanel } from '../registers/ExportPanel';
import { AddDecision } from '../shell/parts';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { PlusIcon } from '../ui/icons';
import { initialsOf } from '../ui/initials';
import { Framed } from './LogPage';
import { useDecisionWords } from './parts';
import { decisionHref, type DecisionsSpace } from './place';
import { aheadOf, dayOf, groupOf, groupsOf, logHeadline, replacedOf, SHOWS, showFrom, type Shown } from './view';

/** How many decisions one list holds before the ways to see part of it are offered. */
const MANY = 8;

/** The decisions in the order of their dates: what is still to decide, what to look back on, and what was decided. */
export function Log({ log, space, views }: { log: DecisionLog; space: DecisionsSpace; views: Parameters<typeof Framed>[0]['views'] }) {
  const { layout, locale } = useLook();
  const router = useRouter();
  const client = useTRPCClient();
  const { project } = useSession();
  const w = useDecisionWords(log.today);
  const params = useLocalSearchParams<{ filter?: string; view?: string }>();
  const [panel, setPanel] = useState<'add' | 'export' | null>(null);
  const phone = layout === 'phone';
  // Run holds what still waits for someone; the whole log is Plan's.
  const all = space === 'run' ? log.decisions.filter((d) => groupOf(d) !== 'decided') : log.decisions;
  const show: Shown = showFrom(space === 'run' ? params.view : params.filter);
  const groups = groupsOf(all, show);
  const at: HeadlineAt = { locale, today: log.today };
  const add = log.canManage ? phone ? <Tool icon={PlusIcon} label={w.add} onPress={() => setPanel('add')} /> : <Go onPress={() => setPanel('add')}>{w.add}</Go> : null;
  const choose = (id: Shown) => router.setParams({ [space === 'run' ? 'view' : 'filter']: id === 'all' ? undefined : id });
  const kinds = SHOWS.map((id) => ({ id, words: w.show[id], count: id === 'all' ? all.length : all.filter((d) => groupOf(d) === id).length })).filter((k) => k.id === show || k.count > 0);
  const filters = all.length > 0 && (all.length > MANY || show !== 'all') ? <Filter label={w.show.label} kinds={kinds} chosen={show} onChoose={choose} small /> : null;
  const close = useShut(panel, setPanel);

  return (
    <>
      <Framed
        space={space}
        view="log"
        views={views}
        end={all.length ? add : null}
        bands={
          <>
            <Ahead log={log} decisions={all} w={w} />
            <Band>
              {filters ? <View style={{ marginBottom: 20 }}>{filters}</View> : null}
              {groups.length ? <Groups groups={groups} log={log} space={space} w={w} /> : all.length ? <Words tone="mute">{w.noneIn[show]}</Words> : null}
              {!all.length ? <Nothing words={log.canManage ? w.empty : w.noneIn.all} {...(log.canManage ? { start: { words: w.add, onPress: () => setPanel('add') } } : null)} /> : null}
              {log.decisions.length ? (
                <View style={{ marginTop: 28 }}>
                  <Acts>
                    <Act href="/plan/decisions/table">{w.table}</Act>
                    <Act onPress={() => setPanel('export')}>{w.export}</Act>
                  </Acts>
                </View>
              ) : null}
            </Band>
          </>
        }
      >
        <LargeThing says={logHeadline(at, all)} level={1} />
      </Framed>
      {panel === 'add' ? <AddDecision space={space} onClose={close} /> : null}
      <ExportPanel open={panel === 'export'} onClose={close} title={w.export} link={({ format, language }) => client.decisions.exportLink.mutate({ projectId: project!.id, format, language })} />
    </>
  );
}

/** The days to the answers that are wanted, on one line, where more than one is near. */
function Ahead({ log, decisions, w }: { log: DecisionLog; decisions: readonly DecisionItem[]; w: DecisionPageWords }) {
  const plan = usePlan();
  const days = aheadOf(decisions, log.today);
  if (!days) return null;
  const calendar = plan.data ? calendarOf(plan.data.calendar.workingWeekdays, plan.data.calendar.holidays) : { isWorkday: () => true };
  return (
    <Band near>
      <Countdown today={log.today} until={days[days.length - 1]!.on} calendar={calendar} notes={days.map(({ on, decisions: due }) => ({ on, words: [...new Set(due.map((d) => holderOf(d, log, w)))].join('\n') }))} />
    </Band>
  );
}

/** Whose answer it is, as short as it can be said. */
const holderOf = (d: DecisionItem, log: DecisionLog, w: DecisionPageWords) => (d.askedOf && !d.askedOf.me ? w.person(d.askedOf.name) : d.askedOf?.me || log.canDecide ? w.whose.short.you : w.whose.short.manager);

type Group = ReturnType<typeof groupsOf<DecisionItem>>[number];

/** What waits stands first and has the wider half; what is behind us stands beside it where there is room. */
function Groups({ groups, log, space, w }: { groups: Group[]; log: DecisionLog; space: DecisionsSpace; w: DecisionPageWords }) {
  const { wide } = usePage();
  const list = (of: Group[]) => (
    <View style={{ gap: 36 }}>
      {of.map((g) => (
        <Decided key={g.id} group={g} log={log} space={space} w={w} />
      ))}
    </View>
  );
  const [open, rest] = [groups.filter((g) => g.id === 'open'), groups.filter((g) => g.id !== 'open')];
  if (!wide || !open.length || !rest.length) return <View style={{ maxWidth: 820 }}>{list(groups)}</View>;
  return (
    <Cols>
      <Col of={7}>{list(open)}</Col>
      <Col of={5}>{list(rest)}</Col>
    </Cols>
  );
}

function Decided({ group, log, space, w }: { group: Group; log: DecisionLog; space: DecisionsSpace; w: DecisionPageWords }) {
  const { layout, locale } = useLook();
  const phone = layout === 'phone';
  const dated = group.decisions.filter((d) => dayOf(d) !== null);
  const rest = group.decisions.filter((d) => dayOf(d) === null);
  const row = (d: DecisionItem) => ({ name: questionOf(locale, d), whole: true, note: noteOf(d, log, w, locale), end: d.status === 'open' && (d.late || !phone) ? <EndOf d={d} log={log} w={w} /> : null, open: { href: decisionHref(space, d) as string }, caret: true });
  return (
    <View>
      <Heading size="title">{w.groups[group.id]}</Heading>
      <Rows label={w.groups[group.id]}>
        {dated.map((d) => (
          <DatedRow key={d.id} when={{ on: dayOf(d)! }} today={log.today} {...row(d)} />
        ))}
      </Rows>
      {rest.length ? (
        <View style={{ marginTop: dated.length ? 20 : 0 }}>
          <Words as="note" weight="600">
            {w.groups.undated}
          </Words>
          <Rows label={w.groups.undated}>
            {rest.map((d) => (
              <Row key={d.id} {...row(d)} />
            ))}
          </Rows>
        </View>
      ) : null}
    </View>
  );
}

/** Whose it is while it is open; what was chosen, and what came of it, once it is decided. */
function noteOf(d: DecisionItem, log: DecisionLog, w: DecisionPageWords, locale: Locale): ReactNode {
  const { after, before } = replacedOf(d, log.decisions);
  const instead = before?.decidedOn ? w.inPlaceOf(before.decidedOn) : null;
  if (d.status === 'open') {
    const whose = d.askedOf && !d.askedOf.me ? w.whoseWith(d.askedOf.name) : d.askedOf?.me || log.canDecide ? w.whose.you : w.whose.manager;
    const facts = d.askedOf ? whose : <Facts of={[whose, w.optionsOf(d.options)]} />;
    return instead ? <Lines of={[facts, instead]} /> : facts;
  }
  const then = after ? w.replaced[after] : d.outcome ? w.turned[d.outcome] : !d.toLookBack && d.lookBackOn ? w.lookOnOf(d.lookBackOn) : null;
  return <Lines of={[d.chosen ? w.choseOf(optionLabel(locale, d.chosen)) : null, instead, then]} />;
}

/** Who holds it, or that its date has passed. */
function EndOf({ d, log, w }: { d: DecisionItem; log: DecisionLog; w: DecisionPageWords }) {
  const { me } = useSession();
  const { layout } = useLook();
  // On a phone the line under the question says who, and the question has their room.
  const name = layout === 'phone' ? null : d.askedOf ? d.askedOf.name : log.canDecide ? (me?.user.name ?? null) : null;
  const mine = d.askedOf ? d.askedOf.me : log.canDecide;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {d.late ? (
        <Words as="note" weight="600" tone="lateInk">
          {w.lateOf(calendarDaysBetween(d.decideBy!, log.today))}
        </Words>
      ) : null}
      {name ? <Face size="small" initials={initialsOf(name)} side={mine ? 'you' : 'us'} /> : null}
    </View>
  );
}
