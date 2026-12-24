/**
 * Contract (docs/ui/pages/roles.md section 17): the points it leaves open, each settled in its place; its dates and the fee
 * they release; and the promises that still need a date. A brief, for the project manager and the co-manager.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import type { DueRule } from '@almodeer/domain';
import { contractPageWords, formatDate, headlines, interpolate, isolateName, partsWords, penaltyWords, pluralise, questionLetter, questionWords } from '@almodeer/i18n';
import { Terms } from '../drawings';
import { Act, Acts, Band, Brief, Col, Cols, Go, Heading, LargeThing, Loading, NotLoaded, NotSaved, NotShared, useInFrame, useLook, usePage, useTell, Words, type Headline } from '../kit';
import { useTRPC } from '../lib/trpc';
import { usePrepareOnOpen } from '../living/data';
import { useLetter } from '../matters/letter';
import { askQuestion, type AskedQuestion } from '../matters/questions';
import { usePlanLive } from '../plan/data';
import { PAGE_HREF } from '../shell/nav';
import { useSession } from '../state/session';
import { initialsOf } from '../ui';
import { Clause, ClauseSources } from './clauses';
import { DatePanel, DatesList, rowKey, rowsOf, SharePanel } from './Dates';
import { EventPanel } from './EventPanel';
import { FromClausePanel } from './FromClause';
import { Point, SettledPoints, useAnswering } from './Points';
import { EditRulePanel, FactRulePanel } from './RulePanel';
import { BeforePayment, SetupPanel } from './Setup';
import { milestoneOf, termsOf } from './terms';
import { PromisePanel, UndatedList, UndatedSection, useUndated } from './Undated';
import { useContract, useRefreshContract, useSettledPoints, type ContractData, type ContractStage, type FactClauses } from './useContract';

type Open =
  | { is: 'dates' | 'undated' | 'setup' | 'clause' }
  | { is: 'date'; key: string; back: boolean }
  | { is: 'share' | 'event'; id: string }
  | { is: 'promise'; id: string; back: boolean }
  | { is: 'rule'; factId: string; label: string; ruleId?: string; version?: number }
  | { is: 'edit'; rule: DueRule; version: number };

export default function ContractPage() {
  const { m, locale } = useLook();
  const w = contractPageWords(locale);
  const name = m.nav.contract;
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  useInFrame({ name, back });
  // The dates follow the Schedule and the contract's reading, and a request is composed for what the client accepted.
  usePlanLive();
  usePrepareOnOpen();
  const { manages, failed, data, clauses } = useContract();
  if (!manages) return <Brief name={name} top={<NotShared back={{ words: m.nav.spaces.plan, href: '/plan' }} />} />;
  if (failed) return <Brief name={name} top={<NotLoaded error={failed.error} onRetry={failed.retry} />} />;
  if (!data) return <Brief name={name} top={<Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }, { kind: 'button' }]} />} />;
  if (data.stage !== 'read')
    return (
      <ClauseSources>
        <NotReadYet name={name} stage={data.stage} data={data} clauses={clauses} />
      </ClauseSources>
    );
  return (
    <ClauseSources>
      <ReadContract name={name} data={data} clauses={clauses} checked={pluralise(locale, w.checked, (data.state.counts?.confirmed ?? 0) + (data.state.counts?.corrected ?? 0))} />
    </ClauseSources>
  );
}

/** What the contract leaves open, as questions. */
function useAsked({ dates, questions, view }: ContractData): AskedQuestion[] {
  const { locale } = useLook();
  const rows = rowsOf(dates);
  const nameOf = (taskId: string) => rows.flatMap((r) => milestoneOf(r) ?? []).find((t) => t.id === taskId)?.name ?? null;
  return questions.questions.map((q) => askQuestion(locale, dates.today, q, { missing: view.missing, nameOf }));
}

/** Before the facts are checked nothing rests on the contract, so the page says what comes first. Its open points can be settled meanwhile. */
function NotReadYet({ name, stage, data, clauses }: { name: string; stage: Exclude<ContractStage, 'read'>; data: ContractData; clauses: FactClauses }) {
  const { m, locale } = useLook();
  const w = contractPageWords(locale);
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const { project } = useSession();
  const readOnly = !!project?.archivedOn;
  const start = useMutation(trpc.reading.start.mutationOptions({ onSettled: () => refresh() }));
  const n = data.state.counts?.proposed ?? 0;
  const reader = { locale, today: data.dates.today };
  const read = data.contractId ? <Act href={`${PAGE_HREF.documents}/${data.contractId}`}>{w.read}</Act> : null;
  const says: Headline | null = stage === 'none' ? headlines.contract.contract(reader) : stage === 'facts' ? headlines.contract.facts(reader, { n }) : null;
  const said = { none: null, facts: w.waitFacts, reading: w.reading, failed: w.readFailed, unread: w.notRead }[stage];
  const canRead = data.state.ai.available;
  const answered = useAnswering(useAsked(data));
  const open = answered.points.filter((p) => !p.settled || p.settled.open).length;
  const points = stage === 'facts' && answered.points.length > 0;
  return (
    <Brief
      name={name}
      top={
        <View style={{ gap: 24 }}>
          {says ? <LargeThing says={says} /> : null}
          {said ? (
            <View aria-live="polite">
              <Words as={says ? 'body' : 'title'} heading={says ? undefined : 1} tone={says ? 'mute' : 'ink'}>
                {said}
              </Words>
            </View>
          ) : null}
          {readOnly ? (
            read
          ) : (
            <Acts>
              {stage === 'none' ? <Go href={`${PAGE_HREF.documents}?add=contract`}>{w.add}</Go> : null}
              {stage === 'facts' ? <Go href={`${PAGE_HREF.documents}/review`}>{w.check}</Go> : null}
              {stage === 'failed' || stage === 'unread' ? (
                <Go waiting={start.isPending} notYet={canRead ? null : m.reading.notConfigured} onPress={() => start.mutate({ projectId: project!.id })}>
                  {stage === 'failed' ? w.readAgain : w.startReading}
                </Go>
              ) : null}
              {read}
            </Acts>
          )}
          {start.error ? <NotSaved error={start.error} /> : null}
        </View>
      }
    >
      {points ? (
        <Band ground="quiet">
          <Heading>{(open ? headlines.contract.settle(reader, { n: open }) : headlines.contract.answered(reader)).lines.join(' ')}</Heading>
          <View style={{ marginTop: 12 }}>
            {answered.points.map((point, i) => (
              <Point key={point.asked.key} point={point} of={answered} shares={data.view.shares} clauses={clauses} readOnly={readOnly} last={i === answered.points.length - 1} level={3} />
            ))}
          </View>
        </Band>
      ) : null}
    </Brief>
  );
}

/** The letter that asks the client every point still open, written in the contract's language. */
function AskClient({ asked, data }: { asked: readonly AskedQuestion[]; data: ContractData }) {
  const { locale, layout } = useLook();
  const w = questionWords(locale).letter;
  const { project } = useSession();
  const to = data.questions.for;
  const person = to?.person?.name ?? null;
  const called = person ?? to?.partyName ?? w.client;
  const language = asked.flatMap((a) => a.of.quotes)[0]?.language ?? 'en';
  const letter = questionLetter(language, data.dates.today, person, asked.map((a) => a.words));
  const { button, panel } = useLetter(`contract:${project!.id}`, { to: { name: called, initials: initialsOf(called), side: 'client' }, language, ...letter });
  return (
    <>
      {button({ as: 'go', wide: layout === 'phone', name: person ? interpolate(w.button, { name: isolateName(locale, person.split(' ')[0]!) }) : w.buttonAnyone })}
      {panel}
    </>
  );
}

/** What was settled on an earlier visit, where nothing is open. */
function WasSettled({ readOnly }: { readOnly: boolean }) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const tell = useTell();
  const rows = useSettledPoints();
  const reopen = useMutation(
    trpc.reading.setFinding.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(contractPageWords(locale).openAgain);
      },
    }),
  );
  if (!rows.length) return null;
  return (
    <>
      <SettledPoints
        rows={rows.map((p) => ({
          id: p.id,
          name: p.name,
          answer: p.answer,
          end: p.on ? formatDate(locale, p.on, 'medium') : null,
          change: p.finding && !readOnly ? () => reopen.mutate({ findingId: p.finding!.id, version: p.finding!.version, status: 'open' }) : null,
        }))}
      />
      {reopen.error ? <NotSaved error={reopen.error} /> : null}
    </>
  );
}

/** What a delay costs, in the contract's own terms; its sums once the fee is confirmed. */
function IfLate({ data, clauses }: { data: ContractData; clauses: FactClauses }) {
  const { locale } = useLook();
  const { wide } = usePage();
  const w = contractPageWords(locale).late;
  const { project } = useSession();
  const { today } = data.dates;
  const rows = rowsOf(data.dates);
  const costs = data.view.penalties.flatMap((p) => {
    const row = p.taskId ? rows.find((r) => milestoneOf(r)?.id === p.taskId) : undefined;
    const on = row?.occurrence?.on ?? null;
    const said = penaltyWords(locale, today, p, on);
    return said ? [{ p, said, goLive: on !== null && on === project?.finishesOn }] : [];
  });
  if (!costs.length) return null;
  return (
    <View style={{ paddingStart: wide ? 40 : 0 }}>
      <Heading size="name">{costs.some((c) => c.goLive) ? w.goLive : w.other}</Heading>
      <View style={{ marginTop: 14, gap: 18 }}>
        {costs.map(({ p, said }) => (
          <View key={p.id} style={{ gap: 4 }}>
            <Words>
              {said.rate}
              <Clause at={clauses(p.id, p.rateClause)} after={said.cap ? undefined : '.'} />
              {said.cap}
              {said.cap ? <Clause at={clauses(p.id, p.capClause)} after="." /> : null}
            </Words>
            <Words as="note" tone="mute" record="whole">
              {p.trigger}
            </Words>
            <Words as="note" tone="mute">
              {said.sum ?? w.noSum}
            </Words>
          </View>
        ))}
      </View>
    </View>
  );
}

function ReadContract({ name, data, clauses, checked }: { name: string; data: ContractData; clauses: FactClauses; checked: string }) {
  const { locale, layout, scale } = useLook();
  const w = contractPageWords(locale);
  const phone = layout === 'phone';
  const { project } = useSession();
  const readOnly = !!project?.archivedOn;
  const [open, setOpen] = useState<Open | null>(null);
  const shut = () => setOpen(null);
  const { dates, view, setup, proposal, proposing, state, contractId } = data;
  const { today } = dates;
  const at = { locale, today };
  const rows = rowsOf(dates);
  const asked = useAsked(data);
  const answered = useAnswering(asked);
  const undated = useUndated(view.undated);
  const terms = termsOf(dates, view, w.dates);
  // The rhythm of the reports is still a question, so the promises that wait for it say so.
  const rhythm = asked.some((q) => q.by === 'rhythm');
  const check = dates.groups.needs_a_date.filter((r) => r.rule);
  const undatedCount = view.undated.length + check.length;
  const says = asked.length ? headlines.contract.settle(at, { n: asked.length }) : answered.points.length ? headlines.contract.answered(at) : headlines.contract.clear(at);

  const read = contractId ? <Act href={`${PAGE_HREF.documents}/${contractId}`}>{w.read}</Act> : null;
  const ask = asked.length && !readOnly ? <AskClient asked={asked} data={data} /> : null;
  const actions = (
    <View style={{ marginTop: phone ? 20 : 24 }}>
      {phone ? (
        <View style={{ gap: 8 }}>
          {ask}
          {read}
        </View>
      ) : (
        <Acts>
          {ask}
          {read}
        </Acts>
      )}
    </View>
  );
  const points = answered.points.length ? (
    <View style={{ marginTop: phone ? 24 : 28 }}>
      {answered.points.map((point, i) => (
        <Point key={point.asked.key} point={point} of={answered} shares={view.shares} clauses={clauses} readOnly={readOnly} last={i === answered.points.length - 1} />
      ))}
    </View>
  ) : (
    <WasSettled readOnly={readOnly} />
  );
  const row = open?.is === 'date' ? rows.concat(check).find((r) => rowKey(r) === open.key) : undefined;
  const share = open?.is === 'share' || open?.is === 'event' ? view.shares.find((s) => s.id === open.id) : undefined;
  const promise = open?.is === 'promise' ? undated.promises.find((p) => p.id === open.id) : undefined;
  const fromList = (is: 'dates' | 'undated', back: boolean) => () => setOpen(back ? { is } : null);
  const documentIdOf = (passageId: string) => {
    for (const s of view.shares) {
      const clause = clauses(s.id);
      if (clause?.passageId === passageId) return clause.documentId;
    }
    return contractId;
  };

  return (
    <Brief
      name={name}
      end={
        // On a phone with large letters its line has room for the page's name alone. The same count is at the page's foot.
        phone && scale > 1.3 ? undefined : (
          <Words as="note" tone="mute">
            {checked}
          </Words>
        )
      }
      top={
        <>
          <LargeThing says={says} />
          {phone && asked.length ? (
            <>
              {actions}
              {points}
            </>
          ) : (
            <>
              {points}
              {actions}
            </>
          )}
        </>
      }
    >
      <Band ground="quiet">
        <Heading end={<Act onPress={() => setOpen({ is: 'dates' })}>{partsWords(locale).asList}</Act>}>{terms.shares.length ? w.dates.title : w.dates.alone}</Heading>
        <View style={{ marginTop: phone ? 18 : 28 }}>{terms.dates.length + terms.shares.length ? <Terms today={today} dates={terms.dates} shares={terms.shares} /> : <Words tone="mute">{w.dates.empty}</Words>}</View>
        {terms.rest > 0 ? (
          <View style={{ marginTop: 12 }}>
            <Act small onPress={() => setOpen({ is: 'dates' })}>
              {pluralise(locale, w.dates.more, terms.rest)}
            </Act>
          </View>
        ) : null}
        <View style={{ marginTop: phone ? 36 : 26 }}>
          <Cols apart={36}>
            <Col of={7}>
              <Heading size="name">{setup.setup ? w.before.titleOnce : w.before.title}</Heading>
              {!proposing ? (
                <BeforePayment setup={setup} readOnly={readOnly} proposal={proposal} documentIdOf={documentIdOf} onChoose={() => setOpen({ is: 'setup' })} />
              ) : proposing.error ? (
                <NotLoaded error={proposing.error} onRetry={proposing.retry} />
              ) : (
                // As tall as what comes, so what is below it stays where it is.
                <View style={{ marginTop: 24 }}>
                  <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 2 }, { kind: 'button' }]} />
                </View>
              )}
            </Col>
            <Col of={5}>
              <IfLate data={data} clauses={clauses} />
            </Col>
          </Cols>
        </View>
      </Band>
      <Band>
        <Heading
          end={
            phone ? undefined : (
              <>
                {readOnly ? null : <Act onPress={() => setOpen({ is: 'clause' })}>{w.undated.fromClause}</Act>}
                <Act href={`${PAGE_HREF.documents}/review`}>{pluralise(locale, w.undated.facts, (state.counts?.confirmed ?? 0) + (state.counts?.corrected ?? 0))}</Act>
              </>
            )
          }
        >
          {undatedCount ? pluralise(locale, w.undated.title, undatedCount) : w.undated.none}
        </Heading>
        <View style={{ marginTop: phone ? 14 : 22 }}>
          <UndatedSection
            of={undated}
            check={check}
            today={today}
            rhythm={rhythm}
            readOnly={readOnly}
            clauses={clauses}
            onOpen={(id) => setOpen({ is: 'promise', id, back: false })}
            onCheck={(key) => setOpen({ is: 'date', key, back: false })}
            onList={() => setOpen({ is: 'undated' })}
          />
        </View>
        {phone ? (
          <View style={{ marginTop: 20 }}>
            <Acts>
              {readOnly ? null : <Act onPress={() => setOpen({ is: 'clause' })}>{w.undated.fromClause}</Act>}
              <Act href={`${PAGE_HREF.documents}/review`}>{pluralise(locale, w.undated.facts, (state.counts?.confirmed ?? 0) + (state.counts?.corrected ?? 0))}</Act>
            </Acts>
          </View>
        ) : null}
      </Band>

      {open?.is === 'dates' ? (
        <DatesList
          view={dates}
          shares={view.shares}
          readOnly={readOnly}
          onRow={(key) => setOpen({ is: 'date', key, back: true })}
          onShare={(id) => setOpen({ is: 'share', id })}
          onPut={(o) => o.factId && setOpen({ is: 'rule', factId: o.factId, label: o.label, ruleId: o.id, version: o.version })}
          onClose={shut}
        />
      ) : null}
      {open?.is === 'undated' ? <UndatedList promises={undated.promises} rhythm={rhythm} today={today} onOpen={(id) => setOpen({ is: 'promise', id, back: true })} onClose={shut} /> : null}
      {open?.is === 'date' && row ? (
        <DatePanel row={row} view={dates} clauses={clauses} readOnly={readOnly} onEdit={() => row.rule && setOpen({ is: 'edit', rule: row.rule, version: dates.versions[row.rule.id]! })} onClose={fromList('dates', open.back)} />
      ) : null}
      {open?.is === 'share' && share ? <SharePanel share={share} view={dates} clauses={clauses} readOnly={readOnly} onPrepare={() => setOpen({ is: 'event', id: share.id })} onClose={fromList('dates', true)} /> : null}
      {open?.is === 'event' && share ? <EventPanel factId={share.id} label={share.trigger} today={today} onClose={shut} /> : null}
      {open?.is === 'promise' && promise ? (
        <PromisePanel
          promise={promise}
          rhythm={rhythm}
          readOnly={readOnly}
          canKeepOff={dates.isProjectManager}
          clauses={clauses}
          onSetRule={() => setOpen({ is: 'rule', factId: promise.id, label: promise.label })}
          onClose={fromList('undated', open.back)}
        />
      ) : null}
      {open?.is === 'rule' ? <FactRulePanel factId={open.factId} label={open.label} {...(open.ruleId ? { ruleId: open.ruleId, version: open.version! } : {})} onClose={shut} /> : null}
      {open?.is === 'edit' ? <EditRulePanel rule={open.rule} version={open.version} onClose={shut} /> : null}
      {open?.is === 'setup' ? <SetupPanel setup={setup} onClose={shut} /> : null}
      {open?.is === 'clause' ? <FromClausePanel onClose={shut} /> : null}
    </Brief>
  );
}
