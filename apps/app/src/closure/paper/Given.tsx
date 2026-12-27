/**
 * Beside the pack once it is approved: giving it to the party, then what is known of it since, and what they answered. Almodeer
 * sends nothing itself: a person copies a link or downloads the pack, and says that they sent it, on which day and to whom.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { PACK_LINK_DAYS } from '@almodeer/domain';
import { closurePaperWords, inMarks, interpolate, isolateName, joinList, outgoingPageWords, personName, pluralise, reportPaperWords, slipDay } from '@almodeer/i18n';
import { Act, Acts, Go, NotSaved, Second, useLanding, useLook, useTell } from '../../kit';
import { Block, Note, opened, People, ShownLink } from '../../links/giving';
import { HowPanel, type HowSent } from '../../links/HowPanel';
import { Links } from '../../links/LinksPanel';
import type { Made } from '../../links/made';
import { useTRPC } from '../../lib/trpc';
import { allowedShare, shareTicks } from '../../reports/delivery/words';
import { usePeople } from '../../screens/hooks';
import { lostOf, untilHere } from '../../ui/untilHere';
import { useClosureList, usePackLinks, type ManagerPack } from '../data';
import { usePackRefusal } from '../refusals';
import { packName } from './facts';
import type { PackSteps } from './usePackSteps';

export const STAGES = '/report/stages';
export const packHref = (id: string) => `/report/stages/closure/${id}`;

export interface GivenProps {
  pack: ManagerPack;
  steps: PackSteps;
  manager: string | null;
  /** The project's own manager, who approves it, gives it and records its answer. */
  leads: boolean;
  made: Made | null;
  /** A link to it that opens was made here, or it was downloaded, so the next thing is to say it went. */
  taken: boolean;
  onLink: (days?: number) => Promise<boolean>;
  onDownload: () => void;
  onLinks: () => void;
  onRecord: () => void;
  onCopy: () => void;
  onPrepared: (id: string) => void;
}

export function Given(props: GivenProps) {
  const { pack, steps } = props;
  const { locale } = useLook();
  const w = closurePaperWords(locale);
  const party = isolateName(locale, pack.party);
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  if (pack.state === 'cancelled')
    return (
      <Block first title={w.cancelled.title}>
        <Note>{interpolate(w.cancelled.body, { party })}</Note>
      </Block>
    );
  // "Reopen" is in the page's menu.
  const menu = steps.reopen.error ? <NotSaved error={steps.reopen.error} why={refused(steps.reopen.error)} /> : null;
  if (pack.state === 'approved') {
    // Something in it changed since: whoever leads it reopens it. Anyone else isn't told more than they can do something about.
    if (!props.leads || pack.actions.export)
      return (
        <>
          {menu}
          <ToGive {...props} />
        </>
      );
    return (
      <Block first title={w.give.stale.title}>
        <Note>{pack.actions.reopen ? w.give.stale.body : w.give.stale.other}</Note>
        {pack.actions.reopen ? (
          <View style={{ marginTop: 12 }}>
            <Go waiting={steps.reopen.isPending} onPress={() => steps.reopen.mutate(undefined, { onSuccess: ({ composed }) => tell(composed ? w.told.reopened : w.told.reopenedAsItWas) })}>
              {w.give.stale.go}
            </Go>
            {menu}
          </View>
        ) : null}
      </Block>
    );
  }
  return (
    <>
      {menu}
      {pack.answer ? <Came {...props} /> : <Has {...props} />}
    </>
  );
}

/** Its link and its file, to take along. The first of them is orange until one was taken. */
function Take({ go, pack, steps, made, onLink, onDownload }: GivenProps & { go: boolean }) {
  const { locale } = useLook();
  const w = closurePaperWords(locale).give;
  const refused = usePackRefusal(pack.party);
  const [shown, setShown] = useState(false);
  const { link, export: file } = pack.actions;
  if (!link && !file) return null;
  const Lead = go ? Go : Act;
  const files = pack.sheet.items.length;
  const download = (as: typeof Lead) => {
    const As = as;
    return (
      <As landing="download" onPress={onDownload}>
        {w.download}
      </As>
    );
  };
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <Acts>
        {link ? (
          <Lead landing="link" waiting={steps.link.isPending} onPress={() => void onLink().then((ok) => setShown(!ok))}>
            {made ? w.linkAgain : w.link}
          </Lead>
        ) : null}
        {file ? download(link ? Act : Lead) : null}
      </Acts>
      {made ? <Note>{files ? pluralise(locale, w.opens, files, { date: made.until }) : interpolate(w.opensNone, { date: made.until })}</Note> : null}
      {made && shown ? <ShownLink url={made.url} words={w.copyFailed} /> : null}
      {steps.link.error ? <NotSaved asked="link" error={steps.link.error} why={refused(steps.link.error)} /> : null}
    </View>
  );
}

/** Whoever represents the party, or the only person known there. A person says anyone else. */
function useFirst(pack: ManagerPack, people: readonly { id: string; name: string }[] | undefined): string[] {
  const parties = usePeople().data?.parties ?? [];
  if (!people) return [];
  const names = parties.flatMap((p) => p.people.filter((x) => x.projectRole === 'client_rep').map((x) => x.name));
  const theirs = people.filter((p) => names.includes(p.name));
  return (theirs.length ? theirs : people.length === 1 ? people : []).map((p) => p.id);
}

function ToGive(props: GivenProps) {
  const { pack, steps, manager, taken } = props;
  const { locale, m } = useLook();
  const words = closurePaperWords(locale);
  const w = words.give;
  const party = isolateName(locale, pack.party);
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  const land = useLanding();
  const marks = pack.actions.markSent;
  const options = useQuery(useTRPC().closurePack.sendOptions.queryOptions({ id: pack.id }, { enabled: marks }));
  const sending = options.data;
  const first = useFirst(pack, sending?.people);
  const [kept, setKept] = useState<HowSent | null>(null);
  const [open, setOpen] = useState(false);
  const { today } = pack;
  const how = kept ?? { on: today, share: [], to: first };
  const to = sending?.people.filter((p) => how.to.includes(p.id)) ?? [];
  const day = slipDay({ locale, today }, how.on);
  // A role is refused for what the pack holds, and for each file that it doesn't read on its own, by name.
  const roles = shareTicks(locale, sending?.refusals ?? []).map(({ role, reasons }) => {
    const items = sending?.unread.find((u) => u.role === role)?.items.map((i) => isolateName(locale, i.replace(/[.\s]+$/, ''))).join(locale === 'ar' ? '؛ ' : '; ');
    const unread = items && role !== 'sponsor' ? interpolate(m.closure.send.unread[role], { items }) : null;
    return { id: role, words: m.outgoing.shareRoles[role], why: [...reasons, unread].filter(Boolean).join(' ') || null };
  });
  const Mark = taken ? Go : Second;
  const mark = () => {
    if (!sending) return;
    land('has');
    const share = allowedShare(how.share, sending.refusals).filter((r) => !roles.find((x) => x.id === r)?.why);
    steps.markSent.mutate({ sentOn: how.on, share, recipients: to.map((p) => p.id) }, { onSuccess: () => tell(interpolate(words.told.sent, { date: day })) });
  };
  return (
    <Block first title={interpolate(w.title, { party })}>
      <Note>{w.fixed}</Note>
      <Take go={!taken} {...props} />
      {!marks ? (
        pack.archived ? null : (
          <View style={{ marginTop: 18 }}>
            <Note>{manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone}</Note>
          </View>
        )
      ) : sending ? (
        <View style={{ marginTop: 22, gap: 12 }}>
          {to.length ? <People of={to.map((p) => ({ name: p.name, party: pack.party }))} client /> : null}
          <Acts>
            <Mark waiting={steps.markSent.isPending} landing="mark" onPress={to.length ? mark : () => setOpen(true)}>
              {to.length ? (how.on === today ? w.today : interpolate(w.on, { date: day })) : w.whom}
            </Mark>
          </Acts>
          {steps.markSent.error ? <NotSaved error={steps.markSent.error} why={refused(steps.markSent.error)} /> : null}
          <Note>{interpolate(w.reads, { party })}</Note>
          {to.length ? (
            <Acts>
              <Act small landing="how" onPress={() => setOpen(true)}>
                {w.other}
              </Act>
            </Acts>
          ) : null}
        </View>
      ) : (
        <View style={{ marginTop: 22 }}>{untilHere(options)}</View>
      )}
      {open && sending ? (
        <HowPanel
          words={{ ...words.how, toNote: interpolate(words.how.toNote, { party }) }}
          always={interpolate(words.how.readersNote, { party })}
          nobody={w.nobody}
          today={today}
          approved={sending.approvedOn ?? today}
          how={how}
          people={sending.people}
          roles={roles}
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
  const { pack, onLinks, onRecord } = props;
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.has;
  const { today } = pack;
  const date = (day: string) => slipDay({ locale, today }, day);
  const live = usePackLinks(pack.id, true).data?.links.find((l) => l.state === 'live');
  const sentOn = pack.sentOn ?? today;
  const readers = (['sponsor', 'team', 'observer'] as const).filter((r) => pack.sharedWith.includes(r));
  return (
    <Block first title={interpolate(w.title, { party: isolateName(locale, pack.party) })} place="has">
      <Note>{sentOn === today ? w.today : interpolate(w.on, { date: date(sentOn) })}</Note>
      {pack.recipients.length ? (
        <View style={{ marginTop: 16 }}>
          <People of={pack.recipients} client />
        </View>
      ) : null}
      <View style={{ marginTop: 16, gap: 8 }}>
        <Note>{pack.archived ? w.archived : interpolate(pack.answerBy < today ? w.was : w.by, { date: date(pack.answerBy) })}</Note>
        {readers.length ? <Note>{interpolate(w.readers, { who: joinList(locale, readers.map((r) => outgoingPageWords(locale).give.readsToo[r])) })}</Note> : null}
        {live ? <Note>{`${interpolate(w.link, { date: date(live.expiresOn) })} ${opened(locale, date, live)}`}</Note> : null}
      </View>
      {pack.actions.recordAnswer ? (
        <View style={{ marginTop: 14 }}>
          <Acts>
            <Second landing="record" onPress={onRecord}>
              {words.menu.record}
            </Second>
          </Acts>
        </View>
      ) : null}
      <Take go={false} {...props} />
      {live && pack.actions.link ? (
        <Acts>
          <Act onPress={onLinks}>{words.menu.links}</Act>
        </Acts>
      ) : null}
    </Block>
  );
}

/** What they answered, and what comes after it. */
function Came(props: GivenProps) {
  const { pack, steps, onCopy, onPrepared } = props;
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.came;
  const refused = usePackRefusal(pack.party);
  const list = useClosureList();
  const packs = list.data?.packs ?? [];
  const answer = pack.answer!;
  const party = isolateName(locale, pack.party);
  const day = slipDay({ locale, today: pack.today }, answer.on);
  const said = answer.reason ? isolateName(locale, answer.reason) : null;
  const inApp = answer.via === 'app';
  if (answer.outcome !== 'signed') {
    const next = packs.find((p) => p.partyId === pack.partyId && p.number > pack.number);
    return (
      <Block first title={w.returned} place="has">
        <Note>{inApp && answer.by ? interpolate(w.returnedOn, { name: personName(locale, answer.by), date: day }) : interpolate(w.returnedPaper, { date: day })}</Note>
        {answer.reason ? (
          <View style={{ marginTop: 12 }}>
            <Note ink>{inMarks(answer.reason)}</Note>
          </View>
        ) : null}
        <View style={{ marginTop: 18 }}>
          <Acts>
            {pack.actions.prepareFrom ? (
              <Go waiting={steps.again.isPending} landing="again" onPress={() => steps.again.mutate(undefined, { onSuccess: (made) => onPrepared(made.id) })}>
                {steps.again.isPending ? words.go.preparing : interpolate(words.go.again, { k: pack.number + 1 })}
              </Go>
            ) : next ? (
              <Act href={packHref(next.id)}>{packName(locale, next.number)}</Act>
            ) : (
              lostOf(list)
            )}
          </Acts>
          {steps.again.error ? <NotSaved error={steps.again.error} why={refused(steps.again.error)} /> : null}
        </View>
      </Block>
    );
  }
  const adds = pack.actions.attachCopy;
  const ends = !pack.archived;
  const Close = adds ? Act : Go;
  return (
    <Block first title={interpolate(inApp ? w.accepted : w.signed, { party })} place="has">
      {inApp && answer.by ? (
        <View style={{ marginTop: 14 }}>
          <People of={[{ name: answer.by, party: interpolate(w.inApp, { date: day }) }]} client />
        </View>
      ) : (
        <Note>{interpolate(w.onPaper, { date: day })}</Note>
      )}
      <View style={{ marginTop: 14, gap: 8 }}>
        <Note>{said ? interpolate(w.some, { what: said }) : inApp ? w.none : w.noneSigned}</Note>
        {inApp ? null : <Note>{pack.signedCopy ? w.copy : w.noCopy}</Note>}
      </View>
      <View style={{ marginTop: 18 }}>
        <Acts>
          {adds ? (
            <Go landing="copy" onPress={onCopy}>
              {w.addCopy}
            </Go>
          ) : null}
          {ends ? <Close href={STAGES}>{w.close}</Close> : null}
        </Acts>
      </View>
      <Take go={false} {...props} />
    </Block>
  );
}

/** Every link that was made to the pack, and the way to a new one. */
export function LinksPanel({ pack, steps, made, onLink, onStopped, onClose }: { pack: ManagerPack; steps: PackSteps; made: Made | null; onLink: (days: number) => Promise<boolean>; onStopped: (id: string) => void; onClose: () => void }) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  const read = usePackLinks(pack.id, true);
  return (
    <Links
      title={words.links.title}
      sub={words.links.body}
      read={read}
      today={pack.today}
      may={pack.actions.link}
      stops={!!read.data?.canManage}
      shut={pack.archived ? words.links.archived : reportPaperWords(locale).links.managerOnly}
      limits={PACK_LINK_DAYS}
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
