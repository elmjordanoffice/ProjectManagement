/**
 * Beside the sheet once it is approved: giving it to whoever it is for, then what is known of it since. Almodeer sends nothing
 * itself: a person copies a link or downloads the file, and says that they sent it, on which day and to whom.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { exportLanguages, LIVE_LINK_DAYS, type ReportLanguage } from '@almodeer/domain';
import { interpolate, isolateName, joinList, outgoingPageWords, personName, pluralise, reportPaperWords, slipDay } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Filter, Go, NotSaved, Second, useLanding, useLook, useTell, Words } from '../../kit';
import { BesideCard, BesideCards } from '../../kit/sheet';
import { kept, keptKey } from '../../lib/kept';
import { useTRPC } from '../../lib/trpc';
import { Note, opened, People, ShownLink } from '../../links/giving';
import { HowPanel, type HowSent } from '../../links/HowPanel';
import { Links } from '../../links/LinksPanel';
import type { Made } from '../../links/made';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { lostOf, untilHere } from '../../ui/untilHere';
import { useReportLinks } from '../delivery/data';
import { allowedShare, shareTicks } from '../delivery/words';
import { useReportsList, type ManagedReport } from '../data';
import { REPORTS_PAGE } from '../page/hrefs';
import { useReportRefusal } from '../page/refusals';
import { ShownAlready } from './Meanwhile';
import { sinceSays } from './parts';
import { useTakeFile } from './takeFile';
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
  /** Opened by the press that makes today's report, which this is already. */
  again: boolean;
  /** How wide what stands beside the sheet is. */
  width: number;
  onLink: (days?: number) => Promise<boolean>;
  onTaken: () => void;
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
      <BesideCard title={w.cancelled.title}>
        <Note>{w.cancelled.body}</Note>
      </BesideCard>
    );
  if (!page.approvalMatches)
    return (
      <BesideCard title={w.give.stale.title}>
        <Note>{page.actions.reopen ? w.give.stale.body : w.give.stale.other}</Note>
        {page.actions.reopen && !readOnly ? (
          <View style={{ marginTop: 12 }}>
            <Go waiting={steps.reopen.isPending} onPress={() => steps.reopen.mutate(undefined, { onSuccess: () => tell(w.told.reopened) })}>
              {w.give.stale.go}
            </Go>
            {steps.reopen.error ? <NotSaved error={steps.reopen.error} why={refused(steps.reopen.error)} /> : null}
          </View>
        ) : null}
      </BesideCard>
    );
  return (
    <BesideCards>
      {/* "Reopen" is in the page's menu. */}
      {steps.reopen.error ? <NotSaved error={steps.reopen.error} why={refused(steps.reopen.error)} /> : null}
      {page.status === 'approved' ? (
        <>
          <ToGive {...props} />
          <Since page={page} steps={steps} />
          <Reached {...props} />
        </>
      ) : (
        <Has {...props} />
      )}
    </BesideCards>
  );
}

/** Under this width of a card its three ways are rows, each with its button at its end. */
const BESIDE = 330;

/** One way out: what it is called, what it is for, and its button. */
function Way({ row, name, note, children }: { row: boolean; name: string; note: string; children: ReactNode }) {
  const { c } = useLook();
  return (
    <View role="listitem" style={[{ borderTopWidth: 1, borderColor: c.hair, paddingTop: 10 }, row ? { flexDirection: 'row', alignItems: 'center', columnGap: 14, paddingBottom: 10 } : { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 }]}>
      <View style={row ? { flex: 1, minWidth: 0 } : { flexGrow: 1, marginBottom: 12 }}>
        <Words weight="600" tight>
          {name}
        </Words>
        <Words as="note" tone="mute">
          {note}
        </Words>
      </View>
      {children}
    </View>
  );
}

/** Its three ways out beside each other, to take along: its link, and its two files. The first of them is orange until one was taken. */
function Take({ page, go, steps, made, isManager, readOnly, width, onLink, onTaken, onDownload }: GivenProps & { go: boolean }) {
  const { locale, scale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.give;
  const refused = useReportRefusal();
  const [shown, setShown] = useState(false);
  const files = useTakeFile(page.id, onTaken);
  // All of it, in whatever it is written in, until one of its languages is asked for.
  const [language, setLanguage] = useState<ReportLanguage>(page.setUp.language);
  const spoken = exportLanguages(page.setUp.language);
  const links = isManager && !readOnly;
  const row = width / scale < BESIDE + 48;
  const copy = () => void onLink().then((ok) => setShown(!ok));
  const Lead = go ? Go : Second;
  return (
    <View style={{ marginTop: 10, gap: 12 }}>
      {spoken.length > 1 ? <Filter small label={w.ways.language} kinds={spoken.map((id) => ({ id, words: id === 'both' ? words.setUp.both : words.languages[id] }))} chosen={language} onChoose={setLanguage} /> : null}
      <View role="list" style={row ? null : { flexDirection: 'row', columnGap: 12 }}>
        {links ? (
          <Way row={row} name={w.ways.link.name} note={w.ways.link.note}>
            <Lead small wide={!row} landing="link" said={made ? w.linkAgain : w.link} waiting={steps.link.isPending} onPress={copy}>
              {w.ways.link.go}
            </Lead>
          </Way>
        ) : null}
        {(['pdf', 'docx'] as const).map((format) => {
          const File = !links && format === 'pdf' ? Lead : Second;
          return (
            <Way key={format} row={row} name={w.ways[format].name} note={w.ways[format].note}>
              <File small wide={!row} landing={format} said={w.ways[format].said} waiting={files.waiting === format} onPress={() => files.take(format, language)}>
                {w.ways[format].go}
              </File>
            </Way>
          );
        })}
      </View>
      {made ? <Note>{interpolate(w.works, { date: made.until })}</Note> : null}
      {made && shown ? <ShownLink url={made.url} words={w.copyFailed} /> : null}
      {steps.link.error ? <NotSaved asked="link" error={steps.link.error} why={refused(steps.link.error)} /> : null}
      {files.error ? <NotSaved asked="file" error={files.error} why={refused(files.error)} /> : null}
      <Acts>
        <Act small landing="download" onPress={onDownload}>
          {w.ways.other}
        </Act>
      </Acts>
    </View>
  );
}

function ToGive(props: GivenProps) {
  const { page, steps: { reopen }, readOnly, taken, made, again } = props;
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.give;
  const tell = useTell();
  const before = useReportLinks(page.id, !made).data?.links.filter((l) => l.state === 'live') ?? [];
  return (
    <BesideCard leads title={toWhom(w.title, page, locale)}>
      {again && page.approvedOn === page.today && page.actions.reopen && !readOnly ? (
        <View style={{ marginTop: 4, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
          <Note>{w.already}</Note>
          <Act small waiting={reopen.isPending} onPress={() => reopen.mutate(undefined, { onSuccess: () => tell(words.told.reopened) })}>
            {words.menu.reopen}
          </Act>
        </View>
      ) : null}
      <Take go={!taken && !readOnly} {...props} />
      {made ? null : <ShownAlready links={before} today={page.today} />}
      <View style={{ marginTop: 10 }}>
        <Note>{[w.fixed, w.sends].join(' ')}</Note>
      </View>
    </BesideCard>
  );
}

/** What the approved paper says that is no longer so, while it hasn't been given. What was kept as it is isn't said again on this device. */
function Since({ page, steps: { takeOver } }: Pick<GivenProps, 'page' | 'steps'>) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).since;
  const refused = useReportRefusal();
  const tell = useTell();
  const trpc = useTRPC();
  const { me } = useSession();
  const { data } = useQuery(trpc.reports.since.queryOptions({ projectId: page.projectId, id: page.id, locale }, { refetchOnMount: 'always' }));
  const key = keptKey(me.user.id, page.projectId, `paperKept.${page.id}`);
  const [keeps, setKeeps] = useState(() => kept.get(key));
  if (!data?.facts.length || data.mark === keeps) return null;
  const { facts, mark } = data;
  const many = facts.length;
  const [only] = facts;
  const keep = () => {
    kept.set(key, mark);
    setKeeps(mark);
  };
  return (
    <BesideCard title={pluralise(locale, w.title, many)} place="since">
      <View role="list" style={{ marginTop: 6, rowGap: 8 }}>
        {facts.map((f) => (
          <View key={f.id} role="listitem">
            <Words as="note" record="whole">
              <Words as="note" weight="600">{`${isolateName(locale, f.name)}: `}</Words>
              {interpolate(w[sinceSays(f)], { was: f.was ?? '', now: f.now ?? '' })}
            </Words>
          </View>
        ))}
      </View>
      {page.actions.reopen ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <Acts>
            <Second small waiting={takeOver.isPending} onPress={() => takeOver.mutate(undefined, { onSuccess: () => tell(w.told) })}>
              {pluralise(locale, w.take, many)}
            </Second>
            <Act small onPress={keep}>
              {many === 1 && only!.how === 'changed' && only!.was ? interpolate(w.keepOne, { was: only!.was }) : w.keep}
            </Act>
          </Acts>
          <Note>{pluralise(locale, w.then, many)}</Note>
          {takeOver.error ? <NotSaved error={takeOver.error} why={refused(takeOver.error)} /> : null}
        </View>
      ) : null}
    </BesideCard>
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

/** Whether it reached them: who has it, and since which day. Almodeer can't know, so a person says it. */
function Reached(props: GivenProps) {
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
  const { today } = page;
  const how = kept ?? { on: today, share: [], to: first.ticked };
  const to = sending?.recipients.filter((r) => how.to.includes(r.key)) ?? [];
  const day = slipDay({ locale, today }, how.on);
  // Everybody who will have it in the app, by name at the client and by role among our own.
  const reads = [
    ...(sending?.readers ?? []).map((r) => (r.observes ? interpolate(w.observes, { name: isolateName(locale, r.name) }) : isolateName(locale, r.name))),
    ...how.share.map((r) => outgoingPageWords(locale).give.readsToo[r]),
  ];
  const mark = () => {
    if (!sending) return;
    land('has');
    steps.markSent.mutate({ sentOn: how.on, share: allowedShare(how.share, sending.refusals), recipients: to.map((r) => r.pick) }, { onSuccess: () => tell(interpolate(words.told.sent, { date: day })) });
  };
  const Mark = taken ? Go : Second;
  return (
    <BesideCard title={w.reached}>
      {!marks ? (
        <View style={{ marginTop: 6 }}>
          <Note>{manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone}</Note>
        </View>
      ) : sending ? (
        <View style={{ marginTop: 12, gap: 12 }}>
          {to.length ? <People of={to} client={page.audience === 'client'} /> : null}
          <Acts>
            <Mark waiting={steps.markSent.isPending} landing="mark" onPress={to.length ? mark : () => setOpen(true)}>
              {to.length ? (how.on === today ? w.today : interpolate(w.on, { date: day })) : w.whom}
            </Mark>
          </Acts>
          {steps.markSent.error ? <NotSaved error={steps.markSent.error} why={refused(steps.markSent.error)} /> : null}
          {reads.length ? <Note>{interpolate(w.reads, { who: joinList(locale, reads) })}</Note> : null}
          {to.length ? (
            <Acts>
              <Act small landing="how" onPress={() => setOpen(true)}>
                {w.how}
              </Act>
            </Acts>
          ) : null}
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>{untilHere(options)}</View>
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
    </BesideCard>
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
    <>
      <BesideCard title={toWhom(w.title, page, locale)} place="has">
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
      </BesideCard>
      {next ? (
        <BesideCard title={interpolate(w.next, { date: date(next) })}>
          <Acts>
            <Act small href={REPORTS_PAGE}>
              {w.schedule}
            </Act>
          </Acts>
        </BesideCard>
      ) : null}
    </>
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
