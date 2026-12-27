/**
 * What the client asked to change (docs/ui/pages/roles.md section 18): the request that waits for an answer, or the place
 * to record one, beside what the contract leaves outside its scope; then every request with how far it has come, and the
 * way a request goes. For the managers.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { changeParts, type ChangeStatus } from '@almodeer/domain';
import { changesHeadline, clauseLabel, inMarks, interpolate, isolateName, pluralise, requestName, scopePageWords, slipDay, slipLateness, daysPast, weighBy, weighTold } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Stones } from '../../drawings';
import { Act, Acts, Done, Facts, Field, Filter, FootLinks, Go, LeadFoot, Row, Rows, Second, Tile, useLanding, useLook, Words } from '../../kit';
import { useSaving } from '../../lib/useSaving';
import type { ChangeItem } from '../../money/data';
import { PAGE_HREF } from '../../shell/navOrder';
import { useShut } from '../../state/goOn';
import { Clause } from '../clauses';
import { ExportPanel } from '../ExportPanel';
import { useSaid } from '../useSaid';
import { Refused } from '../Refused';
import type { Correcting } from '../useCorrection';
import { requestStones, standingRequest } from './compose';
import { Contracted } from './Contracted';
import type { ChangesActs, ChangesSeen, RequestInput } from './contract';
import { DayPanel } from './DayPanel';
import { LONGEST, RequestPanel, useRequestForm, type RequestDraft } from './RequestPanel';
import { ScopeFrame, type ScopeViews } from './ScopeFrame';
import { RequestSteps } from './RequestSteps';

export const requestHref = (id: string) => `/plan/scope/changes/${id}`;

type Open = 'words' | 'new' | 'day' | 'export' | null;

export interface ChangesViewProps {
  seen: ChangesSeen;
  acts: ChangesActs;
  views: ScopeViews;
  tableHref: string;
  opens?: Open;
  /** The request recorded a moment ago. */
  recorded?: string | null;
}

export function ChangesView({ seen, acts, views, tableHref, opens = null, recorded = null }: ChangesViewProps) {
  const { locale, m } = useLook();
  const { today, readOnly, log, askers, edge } = seen;
  const w = scopePageWords(locale);
  const land = useLanding();
  const [open, setOpen] = useState<Open>(opens);
  const [asking, setAsking] = useState(false);
  const [just, setJust] = useState(recorded);
  // The box on the page and the panel with everything a request holds write the same one.
  const written = useRequestForm(null, today);
  const { tell, said } = useSaid('changes-said');
  const close = useShut(open, setOpen);
  const done = (words: string) => tell(words, undefined, !close());
  const now = standingRequest(log, just);
  const boxed = !readOnly && (asking || !now);
  const waiting = log.filter(({ status }) => status === 'assessing').length;
  const others = boxed || !now ? log : log.filter(({ id }) => id !== now.id);
  const record = async (input: RequestInput) => {
    const { id } = await acts.record(input);
    setAsking(false);
    setJust(id);
    if (close()) land(RECORDED);
  };
  return (
    <>
      <ScopeFrame views={views} says={changesHeadline({ locale, today }, { total: log.length, waiting })}>
        {boxed ? (
          <Ask of={written} today={today} onRecord={record} onMore={() => setOpen('new')} onBack={now ? () => setAsking(false) : undefined} />
        ) : now ? (
          <Standing request={now} seen={seen} just={now.id === just} said={said} onWords={() => setOpen('words')} onDay={() => setOpen('day')} />
        ) : null}
        <Outside edge={edge} asked={!boxed && !!now} alone={!boxed && !now} />
        {others.length ? <Requests log={others} all={log.length} today={today} /> : null}
        <Tile size="full" name={w.steps.title}>
          <View style={{ marginTop: 10 }}>
            <RequestSteps edge={edge} at={!boxed && now ? now.status : null} />
          </View>
        </Tile>
        {log.length ? (
          <FootLinks
            ways={[
              ...(readOnly || boxed ? [] : [{ words: w.ask.another, onPress: () => setAsking(true) }]),
              { words: w.table.full, href: tableHref },
              { words: w.table.export, onPress: () => setOpen('export') },
            ]}
          />
        ) : null}
      </ScopeFrame>
      {open === 'new' ? <RequestPanel request={null} today={today} askers={askers} onSave={record} onClose={close} /> : null}
      {open === 'words' && now ? (
        <RequestPanel
          key={now.id}
          request={now}
          today={today}
          askers={askers}
          onSave={async (input, version) => {
            await acts.reword({ id: now.id, version }, input);
            done(w.ask.wordsSaved);
          }}
          onClose={close}
        />
      ) : null}
      {open === 'day' && now ? (
        <DayPanel
          key={now.id}
          title={w.weigh.setTitle}
          about={requestName(locale, now.label)}
          action={w.weigh.keep}
          from={now.receivedOn}
          onSave={async (day) => {
            await acts.setAssessBy(now, day);
            done(weighTold({ locale, today }, day));
          }}
          onClose={close}
        />
      ) : null}
      <ExportPanel open={open === 'export'} onClose={close} title={m.money.changes.exportTitle} link={acts.exportLink} />
    </>
  );
}

const RECORDED = 'request-recorded';

/** Where a request is written down as it came: its words, and one press where it came today from the client. */
function Ask({ of, today, onRecord, onMore, onBack }: { of: Correcting<RequestDraft>; today: string; onRecord: (input: RequestInput) => Promise<void>; onMore: () => void; onBack: (() => void) | undefined }) {
  const { locale, m, layout } = useLook();
  const w = scopePageWords(locale).ask;
  const { busy, error, save } = useSaving();
  const [empty, setEmpty] = useState(false);
  const { words } = of.draft;
  const text = words.trim();
  const more = (
    <Acts>
      <Words as="note" tone="mute">
        {w.today}
      </Words>
      <Act small onPress={onMore}>
        {w.other}
      </Act>
      {onBack ? (
        <Act small onPress={onBack}>
          {m.common.cancel}
        </Act>
      ) : null}
    </Acts>
  );
  return (
    <Tile size="lead" name={w.title}>
      <View style={{ gap: 14 }}>
        <Brought of={of} />
        <Field label={w.title} unlabelled kind="lines" placeholder={w.placeholder} value={words} onChange={(typed) => (setEmpty(false), of.set({ words: typed.slice(0, LONGEST) }))} error={empty ? w.missing : null} />
        <View style={layout === 'phone' ? { gap: 10 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 10 }}>
          <Go wide={layout === 'phone'} waiting={busy} onPress={() => (text ? save(() => onRecord({ words: text, receivedOn: today, origin: 'client', fromPersonId: null }).then(of.done)) : setEmpty(true))}>
            {w.record}
          </Go>
          {more}
        </View>
        {error ? <Refused error={error} /> : null}
      </View>
    </Tile>
  );
}

/** The most characters of a request that stand in the letters of a dark tile's one line. */
const LONG = 120;

/** The request that waits: in the words it came in, the day to weigh it by, and what its answer needs first. */
function Standing({ request, seen: { today, readOnly, edge }, just, said, onWords, onDay }: { request: ChangeItem; seen: ChangesSeen; just: boolean; said: ReactNode; onWords: () => void; onDay: () => void }) {
  const { locale } = useLook();
  const words = scopePageWords(locale);
  const w = words.ask;
  const { from, receivedOn, origin } = request;
  const at = { locale, today };
  const came =
    receivedOn === today
      ? from
        ? interpolate(w.fromToday, { name: isolateName(locale, from.name) })
        : w.today
      : from
        ? interpolate(w.from, { name: isolateName(locale, from.name), day: slipDay(at, receivedOn) })
        : interpolate(w.on, { day: slipDay(at, receivedOn) });
  return (
    <Tile tone="lead" size="lead">
      {/* A long one is read whole, in the letters of a tile's name. */}
      <Words as={request.request.length > LONG ? 'name' : 'lead'} weight="500" heading={2} balance record="whole" style={{ maxWidth: 620 }}>
        {inMarks(request.request)}
      </Words>
      <View style={{ marginTop: 12 }}>
        <WeighBy request={request} edge={edge} today={today} onDay={readOnly ? undefined : onDay} />
      </View>
      <View style={{ marginTop: 4, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 }}>
        {said ?? (just ? <Done words={interpolate(w.recorded, { label: request.label })} landing={RECORDED} /> : null)}
        {!just || from || origin === 'our_side' ? (
          <Words as="note" tone="mute">
            {[origin === 'our_side' ? w.ourOwn : null, came].filter(Boolean).join(' · ')}
          </Words>
        ) : null}
        {readOnly ? null : (
          <Act small onPress={onWords}>
            {w.words}
          </Act>
        )}
      </View>
      <LeadFoot>
        <Go arrow href={requestHref(request.id)}>
          {words.weigh.open}
        </Go>
        {edge.missing && !readOnly ? <Second href={PAGE_HREF.documents}>{interpolate(words.weigh.add, { name: clauseLabel(locale, edge.missing) })}</Second> : null}
      </LeadFoot>
    </Tile>
  );
}

/** "To be weighed by 24 March, ten working days from today", with the clause that gives them. */
function WeighBy({ request: { assessBy, receivedOn }, edge, today, onDay }: { request: Pick<ChangeItem, 'assessBy' | 'receivedOn'>; edge: Pick<ChangesSeen['edge'], 'within' | 'weighAt'>; today: string; onDay: (() => void) | undefined }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).weigh;
  if (!assessBy)
    return (
      <Acts>
        <Words as="note" tone="mute">
          {edge.within ? w.noDay : w.noRule}
        </Words>
        {onDay ? (
          <Act small onPress={onDay}>
            {w.set}
          </Act>
        ) : null}
      </Acts>
    );
  const { words, day, late, counted } = weighBy({ locale, today }, { by: assessBy, receivedOn, within: edge.within });
  const [before = '', rest = ''] = words.split('{day}');
  const [between = '', after = ''] = rest.split('{late}');
  return (
    <Words as="note" tone="mute">
      {before}
      <Words weight="600" tone="ink" piece>
        {day}
      </Words>
      {between}
      {late ? (
        <Words weight="600" tone="lateInk" piece>
          {late}
        </Words>
      ) : null}
      {after}
      {counted ? `${locale === 'ar' ? '، ' : ', '}${counted}` : ''}
      <Clause at={edge.weighAt} />
    </Words>
  );
}

/** What the contract leaves outside, in its own words, and what is missing to compare a request with it. `alone`: nothing stands beside it. */
function Outside({ edge: { outside, missing, read }, asked, alone }: { edge: ChangesSeen['edge']; asked: boolean; alone: boolean }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).outside;
  return (
    <Tile size={alone ? 'full' : 'beside'} name={w.title}>
      <View style={{ gap: 14 }}>
        {outside.map((at) => (
          <View key={at.passageId} style={{ gap: 6 }}>
            <Contracted at={at} />
            <Words as="note">
              <Clause at={at} first />
            </Words>
          </View>
        ))}
        {read ? (
          outside.length ? null : (
            <Words tone="mute">{w.unsaid}</Words>
          )
        ) : (
          <>
            <Words tone="mute">{w.none}</Words>
            <Acts>
              <Act small href={PAGE_HREF.contract}>
                {w.noneGo}
              </Act>
            </Acts>
          </>
        )}
      </View>
      {missing ? (
        <Words as="note" tone="mute" style={{ marginTop: 10 }}>
          {interpolate(asked ? w.missingAsked : w.missing, { name: clauseLabel(locale, missing) })}
        </Words>
      ) : null}
    </Tile>
  );
}

/** How many requests stand on the page before the rest go to the full table. */
const SHOWN = 12;

/** Every other request, with where it stands and how far it has come. */
function Requests({ log, all, today }: { log: readonly ChangeItem[]; all: number; today: string }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).list;
  const facts = useRequestFacts(today);
  const [show, setShow] = useState<ChangeStatus | 'all'>('all');
  const parts = changeParts(log.map(({ status }) => status));
  const kind = parts.some(({ status }) => status === show) ? show : 'all';
  const rows = kind === 'all' ? log : log.filter(({ status }) => status === kind);
  const title = pluralise(locale, log.length < all ? w.others : w.title, log.length);
  return (
    <Tile size="full" name={title}>
      {parts.length > 1 ? (
        <View style={{ marginTop: 4, marginBottom: 8 }}>
          <Filter label={title} kinds={[{ id: 'all', words: w.all }, ...parts.map(({ status, count }) => ({ id: status, words: w.stands[status], count }))]} chosen={kind} onChoose={setShow} />
        </View>
      ) : null}
      <Rows label={w.label}>
        {rows.slice(0, SHOWN).map((one) => (
          <Row key={one.id} name={one.request} open={{ href: requestHref(one.id) }} note={facts(one)} end={<Stones of={requestStones(one, today)} />} />
        ))}
      </Rows>
    </Tile>
  );
}

/** What is said of a request in a list: its number, where it stands, and the day that matters. */
export function useRequestFacts(today: string): (request: ChangeItem) => ReactNode {
  const { locale } = useLook();
  const w = scopePageWords(locale).list;
  const at = { locale, today };
  return ({ label, status, assessBy, receivedOn }) => {
    const waits = status === 'assessing' && assessBy;
    return (
      <Facts
        of={[
          label,
          w.stands[status],
          interpolate(waits ? w.by : w.received, { day: slipDay(at, waits ? assessBy : receivedOn, true) }),
          waits && assessBy < today ? (
            <Words key="late" weight="600" tone="lateInk" piece>
              {slipLateness(locale, daysPast(assessBy, today))}
            </Words>
          ) : null,
        ]}
      />
    );
  };
}
