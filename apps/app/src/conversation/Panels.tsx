import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Linking, View } from 'react-native';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { addCalendarDays, announcementLastDay, cleanWords, CONVERSATION_LIMITS, SAID_WHERE, teamsLink, uuidv7, wordsLength, type SaidWhere } from '@almodeer/domain';
import { interpolate, isolate, names, partsWords, removingRecordLine } from '@almodeer/i18n';
import { corner, corners } from '@almodeer/tokens';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Answers, DayField, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Second, Target, Tool, useFound, useLook, Words } from '../kit';
import { Picture } from '../kit/Picture';
import { apiUrl } from '../lib/config';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useCalendar, usePlan } from '../plan/data';
import { FaceOf } from '../task/parts';
import { useSpots } from '../task/spots';
import { DownloadSimpleIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import type { Details } from './data';
import { ByWhen, ByWhom, Over } from './Giving';
import type { Said } from './hold';
import { toSend } from './naming';
import { lineOf, recordTitle } from './record';
import { useSaving, type Refused } from './saving';
import { Quoted } from './Saying';
import { useTalk } from './talk';
import { useSeats } from './TurnInto';
import { NOTHING, Wording, useWritten } from './Write';

/** The foot of a panel that is filled in: why it wasn't saved, the one button, and what it does. */
function Foot({ refused, children, does }: { refused: Refused | null; children: ReactNode; does?: string }) {
  return (
    <View style={{ gap: 10 }}>
      {refused ? <NotSaved error={refused.error} why={refused.why} /> : null}
      {children}
      {does ? (
        <Words as="small" tone="mute">
          {does}
        </Words>
      ) : null}
    </View>
  );
}

const tooLong = (words: string) => wordsLength(cleanWords(words)) > CONVERSATION_LIMITS.words;

/** What was said somewhere else, with who said it, where and the day. The words stand as theirs, beside the name of whoever added them. */
export function SaidElsewhere({ onClose }: { onClose: () => void }) {
  const { w, projectId, held, acts } = useTalk();
  const client = useTRPCClient();
  const { spot, goTo } = useSpots();
  const { busy, refused, save } = useSaving();
  const yesterday = addCalendarDays(held.today, -1);
  const form = useWritten('said', { ...NOTHING, who: null as string | null, where: 'teams' as SaidWhere, day: held.today as string | null, other: null as string | null });
  const { written, set: write, letGo: clear } = form;
  const { who, where, day } = written;
  // A day that was today or yesterday when it was chosen is a day like any other since.
  const other = written.other ?? (day === held.today || day === yesterday ? null : day);
  // Sent again, it is the same one.
  const [id] = useState(uuidv7);
  const on = other === null ? day : parseDay(other);
  const { said } = w.conversation;
  const sending = toSend(written.text, written.named);
  const seats = useSeats([], []);
  // The team writes here themselves, so whoever isn't of it comes first.
  const people = useMemo(() => [...seats.filter((s) => s.side === 'client' || s.side === 'vendor'), ...seats.filter((s) => s.side !== 'client' && s.side !== 'vendor')], [seats]);
  const missing = !sending.words ? 'words' : tooLong(sending.words) ? 'long' : !who ? 'who' : !on ? 'day' : null;
  const go = async () => {
    if (missing || !who || !on) return;
    const records = sending.records.flatMap((r) => ('keep' in r ? [] : [r]));
    if (!(await save(() => client.conversation.addSaid.mutate({ projectId, id, words: sending.words, personId: who, where, on, records })))) return;
    clear();
    onClose();
    acts.said(w.said.added);
    await acts.fresh();
    await acts.reread();
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={said.action}
      foot={
        <Foot refused={refused} does={said.help}>
          <Go wide onPress={() => void go()} waiting={busy} notYet={missing === 'long' ? w.conversation.refusals.messageTooLong : missing && w.said[missing]} missing={() => goTo(missing === 'long' ? 'words' : (missing ?? 'words'))}>
            {said.add}
          </Go>
        </Foot>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} />
        <View ref={spot('words')}>
          <Over>{said.words}</Over>
          <Wording labelled label={said.words} written={written} write={write} />
        </View>
        <View ref={spot('who')}>
          <ByWhom label={said.who} people={people} chosen={who} onChoose={(id) => write({ who: id })} />
        </View>
        <PickField label={said.where} groups={[SAID_WHERE.map((place) => ({ id: place, words: said.places[place] }))]} chosen={where} onChoose={(place) => write({ where: place })} />
        <View ref={spot('day')} style={{ gap: 14 }}>
          <View>
            <Over>{said.on}</Over>
            <Answers
              label={said.on}
              answers={[
                { id: held.today, words: w.today },
                { id: yesterday, words: w.yesterday },
                { id: 'another', words: w.turn.another },
              ]}
              chosen={other === null ? day : 'another'}
              onAnswer={(id) => write(id === 'another' ? { other: '' } : { other: null, day: id })}
            />
          </View>
          {other === null ? null : <DayField label={said.on} value={other} onChange={(typed) => write({ other: typed })} />}
        </View>
      </View>
    </Panel>
  );
}

/** The manager's word to the whole team: on top for each of them until they have seen it or its last day is past. */
export function Announce({ onClose }: { onClose: () => void }) {
  const { w, projectId, held, acts } = useTalk();
  const client = useTRPCClient();
  const calendar = useCalendar(usePlan().data);
  const { spot, goTo } = useSpots();
  const { busy, refused, save } = useSaving();
  const [id] = useState(uuidv7);
  const last = announcementLastDay(held.today);
  const form = useWritten('announcing', { ...NOTHING, until: last as string | null });
  const { written, set: write, letGo: clear } = form;
  const until = written.until !== null && written.until < held.today ? last : written.until;
  const farthest = addCalendarDays(held.today, CONVERSATION_LIMITS.announcementDaysAtMost);
  const days = useMemo(() => [addCalendarDays(held.today, 3), last, farthest], [held.today, last, farthest]);
  const a = w.announcing;
  const sending = toSend(written.text, written.named);
  const go = async () => {
    if (!sending.words || tooLong(sending.words)) return;
    const records = sending.records.flatMap((r) => ('keep' in r ? [] : [r]));
    if (!(await save(() => client.conversation.announce.mutate({ projectId, id, words: sending.words, until, records })))) return;
    clear();
    onClose();
    acts.said(a.done);
    await acts.fresh();
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={a.title}
      foot={
        <Foot refused={refused} does={w.conversation.announcement.help}>
          <Go wide onPress={() => void go()} waiting={busy} notYet={!sending.words ? a.first : tooLong(sending.words) ? w.conversation.refusals.messageTooLong : null} missing={() => goTo('words')}>
            {a.do}
          </Go>
        </Foot>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} sends />
        <View ref={spot('words')}>
          <Over>{a.words}</Over>
          <Wording labelled label={a.words} written={written} write={write} />
        </View>
        {calendar ? <ByWhen label={a.last} value={until} days={days} onChange={(on) => write({ until: on })} first={held.today} last={farthest} calendar={calendar} /> : null}
      </View>
    </Panel>
  );
}

/** A part of a panel under its own name. */
function PartOf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Words as="note" weight="600" heading={3} balance={false}>
        {title}
      </Words>
      {children}
    </View>
  );
}

const Mute = ({ children }: { children: string }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

/** What is pinned in the channel, the files sent in it, who reads it, and its link to Teams. */
export function FilesAndPins({ onClose, to }: { onClose: () => void; to: (messageId: string) => void }) {
  const { w, projectId, held, acts } = useTalk();
  const { locale } = useLook();
  const trpc = useTRPC();
  const read = useQuery(trpc.conversation.details.queryOptions({ projectId, channelId: held.channel.id }));
  const d = w.conversation.details;
  const details = read.data;
  const run = held.channel.may.run;
  return (
    <Panel open onClose={onClose} title={w.files.title}>
      {details ? (
        <View style={{ gap: 30 }}>
          <PartOf title={d.pins}>
            {details.pinned.length ? (
              details.pinned.map((said) => <MessageRow key={said.id} said={said} onPress={() => to(said.id)} />)
            ) : (
              <Mute>{d.noPins}</Mute>
            )}
          </PartOf>
          <PartOf title={d.files}>
            {details.files.length ? (
              <View role="list">
                {details.files.map((file) => (
                  <FileRow key={file.id} file={file} onPress={() => to(file.messageId)} />
                ))}
              </View>
            ) : (
              <Mute>{d.noFiles}</Mute>
            )}
            {details.moreFiles ? <Mute>{d.newestFiles}</Mute> : null}
          </PartOf>
          <PartOf title={d.readers}>
            <Words>{names(locale, details.readers.map((r) => r.name))}</Words>
            <Mute>{d.readersHelp}</Mute>
          </PartOf>
          {run && held.deputy ? (
            <PartOf title={d.deputy}>
              <Mute>{d.deputyHelp}</Mute>
              <Act small onPress={() => void acts.deputyReads(!details.channel.deputyReads)}>
                {details.channel.deputyReads ? w.readBy.stop : w.readBy.start}
              </Act>
            </PartOf>
          ) : null}
          {run || details.channel.teamsUrl ? <Teams channel={details.channel} run={run} /> : null}
        </View>
      ) : read.isError ? (
        <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 2 }, { kind: 'title' }, { kind: 'rows', count: 3 }]} />
      )}
    </Panel>
  );
}

/** A message in a list, by who said it, the day and its words, going to where it was said. */
function MessageRow({ said, note, onPress }: { said: Said; note?: string; onPress: () => void }) {
  const { w } = useTalk();
  const { locale } = useLook();
  const words = said.words ?? lineOf(locale, said, w.conversation.message.closedRecord);
  return (
    <View>
      <Quoted by={[w.nameOf(said.said ? said.saidBy : said.author), w.date(said.onDay)].join(w.comma)} words={words} people={said.people} records={said.records} onPress={onPress} />
      {note ? (
        <View style={{ paddingStart: 14 }}>
          <Mute>{note}</Mute>
        </View>
      ) : null}
    </View>
  );
}

function FileRow({ file, onPress }: { file: Details['files'][number]; onPress: () => void }) {
  const { c } = useLook();
  const { w, acts } = useTalk();
  const why = acts.why(file.id);
  return (
    <View role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair, paddingVertical: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Target to={{ onPress }} aria-label={`${file.name}. ${w.files.goTo}`} style={{ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' }}>
          {({ hovered }) => (
            <>
              <Words weight="500" record={2} tight style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                {file.name}
              </Words>
              <Words as="note" tone="mute">
                {w.date(file.onDay)}
              </Words>
            </>
          )}
        </Target>
        <Tool icon={DownloadSimpleIcon} label={interpolate(w.conversation.files.download, { name: isolate(file.name) })} onPress={() => void acts.save(file.id)} />
      </View>
      {why ? <NotSaved {...why} /> : null}
    </View>
  );
}

/** The channel's address in Teams: opened by everybody, kept by the manager. */
function Teams({ channel, run }: { channel: Details['channel']; run: boolean }) {
  const { w, projectId, acts } = useTalk();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const { busy, refused, save } = useSaving();
  const [typing, setTyping] = useState<string | null>(null);
  const d = w.conversation.details;
  const url = channel.teamsUrl;
  const wrong = typing !== null && typing.trim() !== '' && teamsLink(typing) === null;
  const keep = async (teamsUrl: string | null) => {
    const saved = await save(async () => {
      await client.conversation.setDetails.mutate({ projectId, channelId: channel.id, changes: { teamsUrl } });
      await qc.invalidateQueries(trpc.conversation.details.pathFilter());
      await acts.fresh();
    });
    if (saved) setTyping(null);
  };
  return (
    <PartOf title={d.teamsLink}>
      <Mute>{d.teamsHelp}</Mute>
      {typing !== null ? (
        <View style={{ gap: 12 }}>
          <Field label={w.files.link} value={typing} onChange={setTyping} focused error={wrong ? w.conversation.refusals.badTeamsLink : null} onSubmit={() => !wrong && typing.trim() && void keep(typing.trim())} />
          {refused ? <NotSaved error={refused.error} why={refused.why} /> : null}
          <Second onPress={() => !wrong && typing.trim() && void keep(typing.trim())} waiting={busy}>
            {w.files.saveLink}
          </Second>
        </View>
      ) : (
        <Acts>
          {url ? (
            <Act small onPress={() => void Linking.openURL(url)}>
              {d.openInTeams}
            </Act>
          ) : null}
          {run ? (
            <Act small onPress={() => setTyping(url ?? '')}>
              {url ? w.menu.change : d.addTeamsLink}
            </Act>
          ) : null}
          {run && url ? (
            <Act small onPress={() => void keep(null)}>
              {w.files.dropLink}
            </Act>
          ) : null}
        </Acts>
      )}
    </PartOf>
  );
}

/** Finding a message by its words, or by the name of a file it carries. There is no way to look by person. */
export function Find({ onClose, to }: { onClose: () => void; to: (messageId: string) => void }) {
  const { w, projectId } = useTalk();
  const { locale } = useLook();
  const trpc = useTRPC();
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState('');
  useEffect(() => {
    const wait = setTimeout(() => setAsked(query.trim()), 200);
    return () => clearTimeout(wait);
  }, [query]);
  const read = useQuery(trpc.conversation.search.queryOptions({ projectId, query: asked }, { enabled: asked !== '', placeholderData: keepPreviousData }));
  const s = w.conversation.search;
  const found = asked ? read.data : undefined;
  useFound(asked, !found || read.isPlaceholderData ? null : !found.hits.length ? s.none : found.more ? `${partsWords(locale).results(found.hits.length)}. ${s.more}` : found.hits.length);
  return (
    <Panel open fills onClose={onClose} title={w.find.title}>
      <Field label={s.label} unlabelled placeholder={s.label} kind="search" value={query} onChange={setQuery} focused />
      <View style={{ marginTop: 16 }}>
        {!asked ? <Mute>{w.find.start}</Mute> : read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : !found ? <Loading blocks={[{ kind: 'rows', count: 3 }]} /> : !found.hits.length ? <Mute>{s.none}</Mute> : null}
      </View>
      {found?.hits.map(({ message, fileId }) => {
        const file = fileId && message.files.find((f) => f.id === fileId);
        return <MessageRow key={message.id} said={message} note={file ? w.inFile(file.name) : undefined} onPress={() => to(message.id)} />;
      })}
      {found?.more ? (
        <View style={{ marginTop: 16 }}>
          <Mute>{s.more}</Mute>
        </View>
      ) : null}
    </Panel>
  );
}

/** A photo as large as the panel is, with the ways to see it whole and to keep it. */
export function Photo({ file, onClose }: { file: Said['files'][number]; onClose: () => void }) {
  const { c } = useLook();
  const { w, keeps, acts, open } = useTalk();
  const client = useTRPCClient();
  // Its link is this person's alone, and ends in five minutes.
  const link = useQuery({ queryKey: ['conversation photo', file.id], queryFn: () => client.conversation.fileLink.mutate({ fileId: file.id }), staleTime: 240_000, gcTime: 0 });
  const [ratio, setRatio] = useState(4 / 3);
  const uri = link.data && `${apiUrl()}${link.data.url}`;
  useEffect(() => {
    if (uri) Image.getSize(uri, (width, height) => height && setRatio(width / height), () => undefined);
  }, [uri]);
  const why = acts.why(file.id);
  return (
    <Panel open onClose={onClose} title={file.name} named>
      {link.isError ? (
        <NotLoaded error={link.error} onRetry={() => void link.refetch()} />
      ) : (
        <View style={{ gap: 14 }}>
          <View style={{ aspectRatio: Math.max(ratio, 0.5), borderRadius: corners.choice, ...corner, overflow: 'hidden', backgroundColor: c.quiet }}>
            {uri ? <Picture said={interpolate(w.conversation.files.photo, { name: file.name })} source={{ uri }} resizeMode="contain" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors /> : null}
          </View>
          {why ? <NotSaved {...why} /> : null}
          <Acts>
            {/* On a phone, keeping it is opening it: the system shows it, and has the ways to keep it. */}
            {uri && isWeb ? (
              <Act small onPress={() => void Linking.openURL(uri)}>
                {w.files.openIt}
              </Act>
            ) : null}
            <Act small onPress={() => void acts.save(file.id)}>
              {w.files.save}
            </Act>
            {keeps ? (
              <Act small onPress={() => open({ is: 'keep', files: [file] })}>
                {w.conversation.files.keep}
              </Act>
            ) : null}
          </Acts>
        </View>
      )}
    </Panel>
  );
}

/** Before a message goes: what stays of it, and what goes with it. */
export function Remove({ said, onClose }: { said: Said; onClose: () => void }) {
  const { locale } = useLook();
  const { w, became, waiting, acts } = useTalk();
  const client = useTRPCClient();
  const { busy, refused, save } = useSaving();
  const r = w.conversation.removing;
  const closed = w.conversation.message.closedRecord;
  const waits = waiting?.cards.some((card) => card.messageIds.includes(said.id));
  const go = async () => {
    if (!(await save(() => client.conversation.remove.mutate({ messageId: said.id })))) return;
    onClose();
    acts.said(w.conversation.message.removed);
    await acts.fresh();
    await acts.reread();
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={r.question}
      foot={
        <Foot refused={refused}>
          <Acts>
            <Go onPress={() => void go()} waiting={busy}>
              {w.remove.do}
            </Go>
            <Second onPress={onClose}>{w.remove.keep}</Second>
          </Acts>
        </Foot>
      }
    >
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <FaceOf name={said.said ? said.saidBy : said.author} side="us" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Words record>{lineOf(locale, said, closed)}</Words>
          </View>
        </View>
        <Words>{r.body}</Words>
        {(became.get(said.id) ?? []).map(({ kind, record }) => (record.open ? <Words key={record.id}>{removingRecordLine(locale, { kind, title: recordTitle(locale, record, closed) })}</Words> : null))}
        {waits ? <Words>{w.records.removing.waits}</Words> : null}
      </View>
    </Panel>
  );
}
