/**
 * Beside the sheet once it is approved: giving it to whoever it is for, then what is known of it since. Almodeer sends nothing
 * itself: a person copies a link or downloads the file, and says that they sent it, on which day and to whom.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useQuery } from '@tanstack/react-query';
import { LIVE_LINK_DAYS, type ShareRole } from '@almodeer/domain';
import { alsoReads, interpolate, isolateName, joinList, outgoingPageWords, personName, pluralise, reportPaperWords, slipDay } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Face } from '../../drawings';
import { Act, Acts, Answers, Field, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Second, useLanding, useLook, useTell, Words, type TextNode } from '../../kit';
import { usePlace } from '../../kit/parts/landing';
import { Ticks } from '../../documents/FileFields';
import { useTRPC } from '../../lib/trpc';
import { useDay } from '../../living/outgoing/DayPanels';
import { usePeople } from '../../screens/hooks';
import { initialsOf } from '../../ui';
import { allowedShare, shareTicks } from '../delivery/words';
import { useReportsList, type ManagedReport } from '../data';
import { REPORTS_PAGE } from '../page/hrefs';
import { useReportRefusal } from '../page/refusals';
import { Asked } from './panels';
import type { ReportSteps } from './useReportSteps';

type Sending = AppRouterOutputs['reportDelivery']['sendOptions'];

/** A link that was just made. The server keeps no copy of it, so it lives only as long as the page. */
export interface Made {
  url: string;
  until: string;
}

interface GivenProps {
  page: ManagedReport;
  steps: ReportSteps;
  manager: string | null;
  isManager: boolean;
  readOnly: boolean;
  made: Made | null;
  /** A link was copied or the file downloaded, so the next thing is to say it went. */
  taken: boolean;
  onLink: (days?: number) => Promise<boolean>;
  onDownload: () => void;
  onLinks: () => void;
  /** Where the same report stands with today's figures. */
  today: string;
}

/** What a report is called by whom it is for: "Give it to Qamar Health Cluster", "The sponsor has it". */
export function toWhom(words: { party: string; client: string; sponsor: string; team: string }, page: Pick<ManagedReport, 'party' | 'audience'>, locale: 'en' | 'ar'): string {
  return page.party && page.audience === 'client' ? interpolate(words.party, { name: isolateName(locale, page.party) }) : words[page.audience];
}

function Block({ title, first = false, size = 'name', place, children }: { title: string; first?: boolean; size?: 'name' | 'body'; place?: string; children?: ReactNode }) {
  const node = usePlace<TextNode>(place);
  return (
    <View style={{ marginTop: first ? 0 : 28 }}>
      <Words as={size} weight="600" heading={first ? 2 : 3} landing ref={node}>
        {title}
      </Words>
      {children}
    </View>
  );
}

const Note = ({ children }: { children: string }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

/** Copies a link, and says so. False where the browser refused, so the page shows the link itself. */
export async function copied(url: string): Promise<boolean> {
  try {
    return await Clipboard.setStringAsync(url);
  } catch {
    return false;
  }
}

export function Given(props: GivenProps) {
  const { page, steps, readOnly } = props;
  const { locale } = useLook();
  const w = reportPaperWords(locale);
  const refused = useReportRefusal();
  const tell = useTell();
  if (page.status === 'cancelled')
    return (
      <Block first title={w.cancelled.title}>
        <Note>{w.cancelled.body}</Note>
      </Block>
    );
  if (!page.approvalMatches)
    return (
      <Block first title={w.give.stale.title}>
        <Note>{page.actions.reopen ? w.give.stale.body : w.give.stale.other}</Note>
        {page.actions.reopen && !readOnly ? (
          <View style={{ marginTop: 12 }}>
            <Go waiting={steps.reopen.isPending} onPress={() => steps.reopen.mutate(undefined, { onSuccess: () => tell(w.told.reopened) })}>
              {w.give.stale.go}
            </Go>
            {steps.reopen.error ? <NotSaved error={steps.reopen.error} why={refused(steps.reopen.error)} /> : null}
          </View>
        ) : null}
      </Block>
    );
  return page.status === 'approved' ? <ToGive {...props} /> : <Has {...props} />;
}

/** Its link and its file, to take along. The first of them is orange until one was taken. */
function Take({ go, steps, made, isManager, readOnly, onLink, onDownload }: GivenProps & { go: boolean }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).give;
  const refused = useReportRefusal();
  const [shown, setShown] = useState(false);
  const links = isManager && !readOnly;
  const Lead = go ? Go : Act;
  const copy = () => void onLink().then((ok) => setShown(!ok));
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <Acts>
        {links ? (
          <Lead landing="link" waiting={steps.link.isPending} onPress={copy}>
            {made ? w.linkAgain : w.link}
          </Lead>
        ) : null}
        {links ? (
          <Act landing="download" onPress={onDownload}>
            {w.download}
          </Act>
        ) : (
          <Lead landing="download" onPress={onDownload}>
            {w.download}
          </Lead>
        )}
      </Acts>
      {made ? <Note>{interpolate(w.works, { date: made.until })}</Note> : null}
      {made && shown ? <Shown url={made.url} words={w.copyFailed} /> : null}
      {steps.link.error ? <NotSaved error={steps.link.error} why={refused(steps.link.error)} /> : null}
    </View>
  );
}

function Shown({ url, words }: { url: string; words: string }) {
  return (
    <View testID="live-link-url">
      <Note>{words}</Note>
      <Words as="note" record="whole">
        {url}
      </Words>
    </View>
  );
}

/** Whoever at its reader's side reads reports like it: the client's representative, or the sponsor. A person says anyone else. */
function useFirst(page: ManagedReport, sending: Sending | undefined): string[] {
  const people = usePeople().data;
  const role = page.audience === 'client' ? 'client_rep' : page.audience === 'sponsor' ? 'sponsor' : null;
  const names = role ? (people?.parties ?? []).flatMap((p) => p.people.filter((x) => x.projectRole === role).map((x) => x.name)) : [];
  const first = sending?.recipients.find((r) => names.includes(r.name) && (page.audience !== 'client' || r.party === page.party));
  return first ? [first.key] : [];
}

function ToGive(props: GivenProps) {
  const { page, steps, manager, isManager, readOnly, taken } = props;
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.give;
  const refused = useReportRefusal();
  const tell = useTell();
  const land = useLanding();
  const trpc = useTRPC();
  const marks = isManager && !readOnly;
  const sending = useQuery(trpc.reportDelivery.sendOptions.queryOptions({ id: page.id }, { enabled: marks })).data;
  const first = useFirst(page, sending);
  const [kept, setKept] = useState<HowSent | null>(null);
  const [open, setOpen] = useState(false);
  const { today } = page;
  const how = kept ?? { on: today, share: [], to: first };
  const to = sending?.recipients.filter((r) => how.to.includes(r.key)) ?? [];
  const day = slipDay({ locale, today }, how.on);
  const mark = () => {
    if (!sending) return;
    land('has');
    steps.markSent.mutate({ sentOn: how.on, share: allowedShare(how.share, sending.refusals), recipients: to.map((r) => r.pick) }, { onSuccess: () => tell(interpolate(words.told.sent, { date: day })) });
  };
  const Mark = taken ? Go : Second;
  return (
    <Block first title={toWhom(w.title, page, locale)}>
      <Note>{w.fixed}</Note>
      <Take go={!taken && !readOnly} {...props} />
      {!marks ? (
        <View style={{ marginTop: 18 }}>
          <Note>{manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone}</Note>
        </View>
      ) : sending ? (
        <View style={{ marginTop: 22, gap: 12 }}>
          {to.length ? <People of={to} client={page.audience === 'client'} /> : null}
          <Acts>
            <Mark waiting={steps.markSent.isPending} landing="mark" onPress={to.length ? mark : () => setOpen(true)}>
              {to.length ? (how.on === today ? w.today : interpolate(w.on, { date: day })) : w.whom}
            </Mark>
          </Acts>
          {steps.markSent.error ? <NotSaved error={steps.markSent.error} why={refused(steps.markSent.error)} /> : null}
          {how.share.length ? <Note>{alsoReads(locale, how.share)}</Note> : null}
          {to.length ? (
            <Acts>
              <Act small landing="how" onPress={() => setOpen(true)}>
                {w.how}
              </Act>
            </Acts>
          ) : null}
        </View>
      ) : null}
      {open && sending ? (
        <HowPanel
          page={page}
          sending={sending}
          how={how}
          onClose={() => setOpen(false)}
          onKeep={(next) => {
            setKept(next);
            setOpen(false);
          }}
        />
      ) : null}
    </Block>
  );
}

function People({ of, client }: { of: readonly { name: string; party: string }[]; client: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      {of.map((r) => (
        <View key={`${r.name}${r.party}`} style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
          <Face initials={initialsOf(r.name)} side={client ? 'client' : 'us'} size="small" />
          <View style={{ flexShrink: 1 }}>
            <Words as="note" weight="600" record>
              {r.name}
            </Words>
            <Words as="note" tone="mute" record>
              {r.party}
            </Words>
          </View>
        </View>
      ))}
    </View>
  );
}

interface HowSent {
  on: string;
  share: ShareRole[];
  to: string[];
}

/** The day it went, who it went to, and who else reads it here. A role that may not read all of it can't be ticked, and says why. */
function HowPanel({ page, sending, how, onKeep, onClose }: { page: ManagedReport; sending: Sending; how: HowSent; onKeep: (how: HowSent) => void; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = reportPaperWords(locale).how;
  const { today } = page;
  const from = sending.approvedOn ?? today;
  const date = (day: string) => slipDay({ locale, today }, day);
  const { day, field } = useDay({ today, from }, { label: w.on, first: w.first, early: interpolate(w.early, { date: date(from) }), chosen: how.on });
  const [share, setShare] = useState(how.share);
  const [to, setTo] = useState(how.to);
  const flip = <T extends string>(all: readonly T[], id: T): T[] => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <Acts>
          <Go notYet={to.length ? null : reportPaperWords(locale).give.nobody} onPress={() => day && onKeep({ on: day, share, to })}>
            {w.keep}
          </Go>
        </Acts>
      }
    >
      <View style={{ gap: 28 }}>
        <Asked title={w.to} note={w.toNote}>
          <Ticks label={w.to} of={sending.recipients.map((r) => ({ id: r.key, words: r.name, record: true, note: r.party, on: to.includes(r.key) }))} onFlip={(id) => setTo((was) => flip(was, id))} />
        </Asked>
        <Asked title={w.on}>
          {from === today ? (
            <>
              <Words weight="600">{interpolate(w.today, { date: date(today) })}</Words>
              <Note>{w.approvedToday}</Note>
            </>
          ) : (
            field
          )}
        </Asked>
        <Asked title={w.readers} note={page.audience === 'client' ? w.readersNote : w.readersOurs}>
          <Ticks
            label={w.readers}
            of={shareTicks(locale, sending.refusals).map(({ role, reasons }) => ({ id: role, words: m.outgoing.shareRoles[role], on: share.includes(role), off: reasons.length > 0, note: reasons.join(' ') || undefined }))}
            onFlip={(id) => setShare((was) => flip(was, id as ShareRole))}
          />
        </Asked>
      </View>
    </Panel>
  );
}

function Has(props: GivenProps) {
  const { page, isManager, onLinks } = props;
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.has;
  const trpc = useTRPC();
  const { today } = page;
  const date = (day: string) => slipDay({ locale, today }, day);
  const sentOn = page.sentOn ?? today;
  const live = useQuery(trpc.reportDelivery.links.queryOptions({ id: page.id })).data?.links.find((l) => l.state === 'live');
  const next = useReportsList('drafts').data?.rules.find((r) => r.kind === page.kind && r.next && r.next > sentOn)?.next ?? null;
  const readers = ([page.commentReaders.sponsor ? 'sponsor' : null, page.commentReaders.team ? 'team' : null] as const).flatMap((r) => (r ? [r] : []));
  return (
    <View>
      <Block first title={toWhom(w.title, page, locale)} place="has">
        <Note>{sentOn === today ? w.today : interpolate(w.on, { date: date(sentOn) })}</Note>
        {page.recipients.length ? (
          <View style={{ marginTop: 16 }}>
            <People of={page.recipients} client={page.audience === 'client'} />
          </View>
        ) : null}
        {readers.length ? (
          <View style={{ marginTop: 12 }}>
            <Note>{interpolate(w.readers, { who: joinList(locale, readers.map((r) => outgoingPageWords(locale).give.readsToo[r])) })}</Note>
          </View>
        ) : null}
        {live ? (
          <View style={{ marginTop: 12 }}>
            <Note>{`${interpolate(words.links.now, { date: date(live.expiresOn) })} ${opened(locale, date, live)}`}</Note>
          </View>
        ) : null}
        <Take go={false} {...props} />
        <Acts>
          {page.actions.live ? <Act href={props.today}>{words.menu.today}</Act> : null}
          {live && isManager ? <Act onPress={onLinks}>{words.menu.links}</Act> : null}
        </Acts>
      </Block>
      {next ? (
        <Block size="body" title={interpolate(w.next, { date: date(next) })}>
          <Acts>
            <Act small href={REPORTS_PAGE}>
              {w.schedule}
            </Act>
          </Acts>
        </Block>
      ) : null}
    </View>
  );
}

/** "Opened 2 times, the last on 10 March." */
function opened(locale: 'en' | 'ar', date: (day: string) => string, link: { opens: number; lastOpenedOn: string | null }): string {
  const w = reportPaperWords(locale).links;
  return `${link.opens && link.lastOpenedOn ? pluralise(locale, w.opened, link.opens, { date: date(link.lastOpenedOn) }) : w.notOpened}.`;
}

const OFFERED = [7, LIVE_LINK_DAYS.standard, LIVE_LINK_DAYS.max] as const;

/** Every link that was made to it: how long each opens, how often it was opened, and the way to stop one. A new one opens as long as is said here. */
export function LinksPanel({ page, steps, made, onLink, onClose }: { page: ManagedReport; steps: ReportSteps; made: Made | null; onLink: (days: number) => Promise<boolean>; onClose: () => void }) {
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.links;
  const refused = useReportRefusal();
  const tell = useTell();
  const trpc = useTRPC();
  const read = useQuery(trpc.reportDelivery.links.queryOptions({ id: page.id }));
  const [choice, setChoice] = useState<string>(String(LIVE_LINK_DAYS.standard));
  const [typed, setTyped] = useState('');
  const date = (day: string) => slipDay({ locale, today: page.today }, day);
  const days = Number(choice === 'other' ? typed : choice);
  const right = Number.isInteger(days) && days >= LIVE_LINK_DAYS.min && days <= LIVE_LINK_DAYS.max;
  const { data } = read;
  const may = data?.canManage && page.actions.deliver;
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      sub={w.body}
      foot={
        may ? (
          <>
            <Acts>
              <Go waiting={steps.link.isPending} notYet={right ? null : w.range} onPress={() => void onLink(days)}>
                {steps.link.isPending ? w.making : w.make}
              </Go>
            </Acts>
            {steps.link.error ? <NotSaved error={steps.link.error} why={refused(steps.link.error)} /> : null}
          </>
        ) : undefined
      }
    >
      {read.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 2 }]} />
      ) : !data ? (
        <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <View style={{ gap: 26 }}>
          {may ? (
            <Asked title={w.days}>
              <Answers label={w.days} answers={[...OFFERED.map((n) => ({ id: String(n), words: w.choices[n as 7 | 30 | 90] })), { id: 'other', words: w.choices.other }]} chosen={choice} onAnswer={setChoice} />
              {choice === 'other' ? (
                <View style={{ marginTop: 14 }}>
                  <Field label={w.days} kind="number" focused help={w.range} value={typed} onChange={setTyped} />
                </View>
              ) : null}
            </Asked>
          ) : (
            <Note>{w.managerOnly}</Note>
          )}
          {made ? (
            <Asked title={w.shown} note={w.shownNote}>
              <View testID="live-link-url">
                <Words as="note" record="whole">
                  {made.url}
                </Words>
              </View>
            </Asked>
          ) : null}
          <Asked title={w.made}>
            {data.links.length ? (
              <Rows label={w.made}>
                {data.links.map((l) => (
                  <Row
                    key={l.id}
                    name={<>{interpolate(l.state === 'live' ? w.until : l.state === 'expired' ? w.ended : w.stopped, { date: date(l.state === 'revoked' ? (l.revokedOn ?? l.expiresOn) : l.expiresOn) })}</>}
                    note={`${interpolate(w.by, { date: date(l.madeOn), name: personName(locale, l.madeBy) })}. ${opened(locale, date, l)}`}
                    end={
                      may && l.state === 'live' ? (
                        <Act small waiting={steps.stop.isPending && steps.stop.variables === l.id} said={interpolate(w.stopSaid, { date: date(l.madeOn) })} onPress={() => steps.stop.mutate(l.id, { onSuccess: () => tell(words.told.stopped) })}>
                          {w.stop}
                        </Act>
                      ) : undefined
                    }
                  />
                ))}
              </Rows>
            ) : (
              <Note>{w.none}</Note>
            )}
            {steps.stop.error ? <NotSaved error={steps.stop.error} why={refused(steps.stop.error)} /> : null}
          </Asked>
        </View>
      )}
    </Panel>
  );
}
