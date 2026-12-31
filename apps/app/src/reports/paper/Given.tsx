/**
 * Beside the sheet once it is approved: giving it to whoever it is for, then what is known of it since. Almodeer sends nothing
 * itself: a person copies a link or downloads the file, and says that they sent it, on which day and to whom.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LIVE_LINK_DAYS } from '@almodeer/domain';
import { interpolate, isolateName, joinList, outgoingPageWords, personName, reportPaperWords, slipDay } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Go, NotSaved, Second, useLanding, useLook, useTell } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { Block, Note, opened, People, ShownLink } from '../../links/giving';
import { HowPanel, type HowSent } from '../../links/HowPanel';
import { Links } from '../../links/LinksPanel';
import type { Made } from '../../links/made';
import { usePeople } from '../../screens/hooks';
import { lostOf, untilHere } from '../../ui/untilHere';
import { useReportLinks } from '../delivery/data';
import { allowedShare, shareTicks } from '../delivery/words';
import { useReportsList, type ManagedReport } from '../data';
import { REPORTS_PAGE } from '../page/hrefs';
import { useReportRefusal } from '../page/refusals';
import { ShownAlready } from './Meanwhile';
import type { ReportSteps } from './useReportSteps';

type Sending = AppRouterOutputs['reportDelivery']['sendOptions'];

interface GivenProps {
  page: ManagedReport;
  steps: ReportSteps;
  manager: string | null;
  isManager: boolean;
  readOnly: boolean;
  made: Made | null;
  /** A link to it that opens was made here, or the file was downloaded, so the next thing is to say it went. */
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
  return (
    <>
      {/* "Reopen" is in the page's menu. */}
      {steps.reopen.error ? <NotSaved error={steps.reopen.error} why={refused(steps.reopen.error)} /> : null}
      {page.status === 'approved' ? <ToGive {...props} /> : <Has {...props} />}
    </>
  );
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
      {made && shown ? <ShownLink url={made.url} words={w.copyFailed} /> : null}
      {steps.link.error ? <NotSaved asked="link" error={steps.link.error} why={refused(steps.link.error)} /> : null}
    </View>
  );
}

/**
 * Whoever at its reader's side reads reports like it, the client's representative or the sponsor, is ticked beforehand. Near are
 * all it is written for: everybody at the client, or the sponsor. A person says anyone else.
 */
function useFirst(page: ManagedReport, sending: Sending | undefined): { ticked: string[]; near: string[] } {
  const people = usePeople().data;
  const role = page.audience === 'client' ? 'client_rep' : page.audience === 'sponsor' ? 'sponsor' : null;
  const names = role ? (people?.parties ?? []).flatMap((p) => p.people.filter((x) => x.projectRole === role).map((x) => x.name)) : [];
  const theirs = (sending?.recipients ?? []).filter((r) => page.audience !== 'client' || r.party === page.party);
  const first = theirs.find((r) => names.includes(r.name));
  return { ticked: first ? [first.key] : [], near: (page.audience === 'client' ? theirs : theirs.filter((r) => names.includes(r.name))).map((r) => r.key) };
}

function ToGive(props: GivenProps) {
  const { page, steps, manager, isManager, readOnly, taken } = props;
  const { locale, m } = useLook();
  const words = reportPaperWords(locale);
  const w = words.give;
  const refused = useReportRefusal();
  const tell = useTell();
  const land = useLanding();
  const trpc = useTRPC();
  const marks = isManager && !readOnly;
  const options = useQuery(trpc.reportDelivery.sendOptions.queryOptions({ id: page.id }, { enabled: marks }));
  const sending = options.data;
  const first = useFirst(page, sending);
  const [kept, setKept] = useState<HowSent | null>(null);
  const [open, setOpen] = useState(false);
  const before = useReportLinks(page.id, !props.made).data?.links.filter((l) => l.state === 'live') ?? [];
  const { today } = page;
  const how = kept ?? { on: today, share: [], to: first.ticked };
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
      {props.made ? null : <ShownAlready links={before} today={today} />}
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
          {how.share.length ? <Note>{interpolate(words.has.readers, { who: joinList(locale, how.share.map((r) => outgoingPageWords(locale).give.readsToo[r])) })}</Note> : null}
          {to.length ? (
            <Acts>
              <Act small landing="how" onPress={() => setOpen(true)}>
                {w.how}
              </Act>
            </Acts>
          ) : null}
        </View>
      ) : (
        <View style={{ marginTop: 22 }}>{untilHere(options)}</View>
      )}
      {open && sending ? (
        <HowPanel
          words={words.how}
          always={page.audience === 'client' ? words.how.readersNote : words.how.readersOurs}
          nobody={w.nobody}
          today={today}
          approved={sending.approvedOn ?? today}
          how={how}
          people={sending.recipients.map((r) => ({ id: r.key, name: r.name, note: r.party, near: first.near.includes(r.key) }))}
          roles={shareTicks(locale, sending.refusals).map(({ role, reasons }) => ({ id: role, words: m.outgoing.shareRoles[role], why: reasons.join(' ') || null }))}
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

function Has(props: GivenProps) {
  const { page, isManager, onLinks } = props;
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.has;
  const { today } = page;
  const date = (day: string) => slipDay({ locale, today }, day);
  const sentOn = page.sentOn ?? today;
  const links = useReportLinks(page.id, true);
  const live = links.data?.links.find((l) => l.state === 'live');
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
        {lostOf(links)}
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

/** Every link that was made to it, and the way to a new one. */
export function LinksPanel({ page, steps, made, onLink, onStopped, onClose }: { page: ManagedReport; steps: ReportSteps; made: Made | null; onLink: (days: number) => Promise<boolean>; onStopped: (id: string) => void; onClose: () => void }) {
  const words = reportPaperWords(useLook().locale);
  const refused = useReportRefusal();
  const tell = useTell();
  const read = useReportLinks(page.id, true);
  return (
    <Links
      title={words.links.title}
      sub={words.links.body}
      read={read}
      today={page.today}
      may={!!read.data?.canManage && page.actions.deliver}
      shut={words.links.managerOnly}
      limits={LIVE_LINK_DAYS}
      made={made}
      link={steps.link}
      stop={steps.stop}
      why={refused}
      onLink={onLink}
      onStop={(id) =>
        steps.stop.mutate(id, {
          onSuccess: () => {
            onStopped(id);
            tell(words.told.stopped);
          },
        })
      }
      onClose={onClose}
    />
  );
}
