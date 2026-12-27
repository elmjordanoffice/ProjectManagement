import { Fragment, type ReactNode } from 'react';
import { Image, Linking, Text, View } from 'react-native';
import { interpolate, isolate, keepTogether, slipLateness, textDirection } from '@almodeer/i18n';
import { messageRuns, type MessageRun } from '@almodeer/domain';
import { corner, corners } from '@almodeer/tokens';
import { Stone } from '../drawings/marks';
import { Act, Acts, NotSaved, useLook, Words, edge, Target, type Press } from '../kit';
import { API_URL } from '../lib/config';
import { fileSize } from '../plan/attachments';
import { useTaskSheet } from '../plan/TaskSheet';
import { Icon } from '../ui/Icon';
import { FileIcon } from '../ui/icons';
import { domProps, isWeb } from '../ui/web';
import type { OpenRecord, RecordCard, RecordView } from './data';
import type { Said } from './hold';
import { recordOpens, recordStands, recordTitle } from './record';
import { useTalk } from './talk';

/** How wide a message's words run, which is as far as the eye goes back from one line to the next. */
export const MEASURE = 560;

/** A record named last stands under the words as a card, so the words end before it. */
function runsOf(words: string, people: Said['people']): MessageRun[] {
  const runs = messageRuns(words, people);
  while (runs.length) {
    const last = runs.at(-1)!;
    if (last.kind !== 'record' && !(last.kind === 'text' && !last.text.trim())) break;
    runs.pop();
  }
  return runs;
}

/** What somebody wrote, in its own language: the people it names set apart, the records it names by their titles, its addresses as links. */
export function SaidWords({ said, small = false, cards = false, marked }: { said: Pick<Said, 'words' | 'people' | 'records'>; small?: boolean; /** The records they name stand under them as cards, so those they end with aren't said twice. */ cards?: boolean; /** Those of them that something was filled in from. */ marked?: string | null }) {
  const { locale, m } = useLook();
  const words = said.words ?? '';
  const runs = cards ? runsOf(words, said.people) : messageRuns(words, said.people);
  if (!runs.length) return null;
  return (
    <Words as={small ? 'note' : 'body'} record="whole" balance={false} style={{ maxWidth: MEASURE }}>
      {runs.map((run, i) => {
        if (run.kind === 'person') return <Words key={i} weight="600" piece>{run.text}</Words>;
        if (run.kind === 'record') return <Words key={i} weight="600">{recordTitle(locale, said.records[run.place] ?? { open: false }, m.conversation.message.closedRecord)}</Words>;
        if (run.kind === 'link') return <Address key={i} href={run.href} />;
        const at = marked ? run.text.indexOf(marked) : -1;
        if (at < 0) return run.text;
        return (
          <Fragment key={i}>
            {run.text.slice(0, at)}
            <Words weight="600" style={{ textDecorationLine: 'underline' }}>
              {marked}
            </Words>
            {run.text.slice(at + marked!.length)}
          </Fragment>
        );
      })}
    </Words>
  );
}

/** An address somebody wrote. It leads outside, in a tab of its own, and nothing is read from it here. */
function Address({ href }: { href: string }) {
  const { dir, m } = useLook();
  return (
    <Text
      role="link"
      aria-label={`${href}. ${m.conversation.message.outsideLink}`}
      {...(isWeb ? ({ href, hrefAttrs: { target: '_blank', rel: 'noreferrer noopener' } } as object) : { onPress: () => void Linking.openURL(href) })}
      {...domProps({ dir: dir === 'rtl' ? 'ltr' : undefined })}
      style={{ textDecorationLine: 'underline' }}
    >
      <Words>{keepTogether(href)}</Words>
    </Text>
  );
}

/** Where a record is opened: a task over the page, anything else on its own page. */
export function useOpens(): (record: OpenRecord | Extract<RecordView, { open: true }>) => Press | null {
  const tasks = useTaskSheet();
  const { manages } = useTalk();
  return (record) => {
    const to = recordOpens(record, manages);
    return to === null ? null : 'task' in to ? { onPress: () => tasks.open(to.task) } : to;
  };
}

/** A record as a message shows it, or `plain` in a list of them: how it stands, its name, whose it is and when. */
export function RecordLine({ record, plain = false }: { record: RecordCard | RecordView; plain?: boolean }) {
  const { c, lift, locale, m } = useLook();
  const { w, held } = useTalk();
  const opens = useOpens();
  const closed = w.conversation.message.closedRecord;
  const line = { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: 12, alignSelf: 'stretch' as const, minHeight: 44 };
  const shape = plain ? line : { ...line, maxWidth: 460, paddingVertical: 12, paddingHorizontal: 14, borderRadius: corners.choice, ...corner, backgroundColor: c.raised, boxShadow: lift };
  if (!record.open)
    return (
      <View style={shape}>
        <Words as="note" tone="mute">
          {closed}
        </Words>
      </View>
    );
  const { stone, words, late } = recordStands(locale, m, w, record, held.today, (days) => slipLateness(locale, days));
  const inside = (hovered: boolean) => (
    <>
      <View style={{ paddingTop: 4 }}>
        <Stone state={stone} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words weight="500" record tight style={hovered ? { textDecorationLine: 'underline' } : undefined}>
          {recordTitle(locale, record, closed)}
        </Words>
        {words || late ? (
          <Words as="note" tone="mute">
            {words}
            {words && late ? ' · ' : null}
            {late ? (
              <Words weight="600" tone="lateInk">
                {late}
              </Words>
            ) : null}
          </Words>
        ) : null}
      </View>
    </>
  );
  const to = opens(record);
  return to ? (
    <Target to={to} style={shape}>
      {({ hovered }) => inside(hovered)}
    </Target>
  ) : (
    <View style={shape}>{inside(false)}</View>
  );
}

/** The records a message names, each once, under its words. */
export function RecordCards({ records }: { records: readonly RecordCard[] }) {
  const each = [...new Map(records.map((r, i) => [r.open ? r.id : `closed ${i}`, r])).entries()];
  return each.length ? (
    <View style={{ gap: 8, marginTop: 8, alignSelf: 'stretch' }}>
      {each.map(([key, record]) => (
        <RecordLine key={key} record={record} />
      ))}
    </View>
  ) : null;
}

/** The files of a message: a photo as a picture that opens, any other as a line that is saved when pressed. */
export function Files({ files }: { files: Said['files'] }) {
  return files.length ? (
    <View style={{ gap: 8, marginTop: 8, alignSelf: 'stretch' }}>
      {files.map((file) => (file.kind === 'photo' ? <Photo key={file.id} file={file} /> : <FileLine key={file.id} file={file} />))}
    </View>
  ) : null;
}

const PHOTO = { width: 360, height: 220 };

function Photo({ file }: { file: Said['files'][number] }) {
  const { c } = useLook();
  const { w, open } = useTalk();
  return (
    <Target
      to={{ onPress: () => open({ is: 'photo', file }) }}
      aria-label={interpolate(w.conversation.files.photo, { name: isolate(file.name) })}
      style={({ hovered }) => ({ width: PHOTO.width, maxWidth: '100%', borderRadius: corners.choice, ...corner, overflow: 'hidden', ...edge(hovered ? c.control : c.hair, 1) })}
    >
      <View style={{ aspectRatio: PHOTO.width / PHOTO.height, backgroundColor: c.quiet }}>{file.thumbnail ? <Image source={{ uri: `${API_URL}${file.thumbnail}` }} resizeMode="cover" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors /> : null}</View>
      <View style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
        <Words as="small" tone="mute" record={1}>
          {file.name}
        </Words>
      </View>
    </Target>
  );
}

export function FileLine({ file }: { file: Pick<Said['files'][number], 'id' | 'name' | 'size'> }) {
  const { c, locale, m } = useLook();
  const { acts, w } = useTalk();
  const size = fileSize(locale, file.size, m.task.activity.size);
  const why = acts.why(file.id);
  return (
    <View>
      <Target to={{ onPress: () => void acts.save(file.id) }} aria-label={`${interpolate(w.conversation.files.download, { name: isolate(file.name) })}${locale === 'ar' ? '، ' : ', '}${size}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, maxWidth: '100%', alignSelf: 'flex-start' }}>
        {({ hovered }) => (
          <>
            <Icon icon={FileIcon} size={18} color={c.mute} />
            <Words as="note" weight="500" record={1} style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
              {file.name}
            </Words>
            <Words as="small" tone="mute" piece>
              {size}
            </Words>
          </>
        )}
      </Target>
      {why ? <NotSaved {...why} /> : null}
    </View>
  );
}

/** What a message became, each opening the record, with the way back while it was made on this visit. */
export function Became({ said }: { said: Said }) {
  const { w, became, acts } = useTalk();
  const { locale, m } = useLook();
  const opens = useOpens();
  const undo = acts.undoOf(said.id);
  const records = became.get(said.id) ?? [];
  if (!records.length) return null;
  return (
    <View style={{ marginTop: 6, gap: 2 }}>
      {records.map(({ kind, due, record }, i) => {
        if (!record.open) return null;
        const open = record.type === 'decision' && !record.decided;
        const words = w.becameWords(kind, { due, open });
        const to = opens(record);
        const done = (record.type === 'plan_task' && record.status === 'done') || (record.type === 'decision' && record.decided);
        return (
          <View key={record.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }}>
            <Stone state={done ? 'done' : record.type === 'plan_task' && record.overdue ? 'late' : 'open'} />
            <Acts>
              {to ? (
                <Act small {...to} said={`${words}: ${recordTitle(locale, record, '')}`} landing={`kept ${said.id} ${record.id}`}>
                  {words}
                </Act>
              ) : (
                <Words as="note">{words}</Words>
              )}
              {undo && i === records.length - 1 ? (
                <Act small onPress={undo}>
                  {m.plan.undo}
                </Act>
              ) : null}
            </Acts>
          </View>
        );
      })}
    </View>
  );
}

/** What somebody said, quoted: a bar, who said it, and their own words in their own direction. */
export function Bar({ by, words, hovered = false, children }: { by: string; words: string; hovered?: boolean; children: ReactNode }) {
  const { c, dir } = useLook();
  return (
    <View style={{ borderStartWidth: 2, borderColor: hovered ? c.ink : c.control, paddingStart: 12 }}>
      <Words as="note" tone="mute" record>
        {by}
      </Words>
      <View style={{ direction: textDirection(words, dir) }}>{children}</View>
    </View>
  );
}

/** What somebody said, beside what came of it. Pressed, it goes to the message. */
export function Quoted({ by, words, people, records, marked, onPress }: { /** Who said it, and what else is said over the words. */ by: string; words: string; people: Said['people']; records: readonly RecordCard[]; marked?: string | null; onPress?: () => void }) {
  const inside = (hovered: boolean) => (
    <Bar by={by} words={words} hovered={hovered}>
      <SaidWords small marked={marked} said={{ words, people, records: [...records] }} />
    </Bar>
  );
  return onPress ? (
    <Target to={{ onPress }} style={{ marginTop: 10, alignSelf: 'stretch' }}>
      {({ hovered }) => inside(hovered)}
    </Target>
  ) : (
    <View style={{ marginTop: 10 }}>{inside(false)}</View>
  );
}
