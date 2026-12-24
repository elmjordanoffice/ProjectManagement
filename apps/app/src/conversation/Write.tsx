import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { cleanWords, CONVERSATION_LIMITS, mentionMatches, mentionQuery, wordsLength } from '@almodeer/domain';
import { interpolate, isolate } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Act, Acts, NotSaved, Target, useLook, useTell, Words, Writing } from '../kit';
import { Round } from '../kit/parts/Choosing';
import { pickDocument } from '../lib/files';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useKeptDraft } from '../task/drafts';
import { FaceOf } from '../task/parts';
import { Icon } from '../ui/Icon';
import { ArrowUpIcon, PaperclipIcon, XIcon } from '../ui/icons';
import { Stone } from '../drawings/marks';
import { recordQuery, toField, toSend, type Named } from './naming';
import { upload, type Attached, type Written } from './outbox';
import { lineOf, recordTitle } from './record';
import { useTalk, type Answering } from './talk';

/** From here on, how many letters are left is said. */
const NEARLY = 200;
const NOTHING: Written = { text: '', named: [], files: [] };
const some = ({ text, files }: Written): boolean => text !== '' || files.length > 0;

/** What is being written in a place, kept when the page is left. */
export function useWritten(place: string) {
  const [written, change] = useKeptDraft(place, NOTHING, some);
  const write = (next: Partial<Written>) => change((now) => ({ ...now, ...next }));
  return { written, write, clear: () => change(() => NOTHING) };
}

/** The words of a message with the people "@" offers and the records "#" does. */
export function Wording({ label, labelled, written, write, onSend, end, focused, field, onEscape }: { label: string; labelled?: boolean; written: Pick<Written, 'text' | 'named'>; write: (next: { text: string; named?: Named[] }) => void; onSend?: () => void; end?: ReactNode; focused?: boolean; field?: Ref<{ focus: () => void }>; onEscape?: () => boolean }) {
  const { locale } = useLook();
  const { w, projectId, held } = useTalk();
  const trpc = useTRPC();
  const [caret, setCaret] = useState(written.text.length);
  const { text, named } = written;
  const person = mentionQuery(text, caret);
  const record = person ? null : recordQuery(text, caret);
  const people = useQuery(trpc.conversation.mentionable.queryOptions({ projectId, channelId: held.channel.id }, { enabled: person !== null }));
  const found = useQuery(trpc.conversation.recordable.queryOptions({ projectId, query: record?.query ?? '' }, { enabled: record !== null, placeholderData: keepPreviousData }));
  const matches = person ? mentionMatches(people.data?.people ?? [], person.query) : [];
  const records = record ? (found.data?.records ?? []).flatMap((r) => (r.open ? [r] : [])) : [];
  const left = CONVERSATION_LIMITS.words - wordsLength(cleanWords(toSend(text, named).words));
  const put = (start: number, typed: number, words: string) => {
    // What was typed is replaced; the text after the caret is kept once.
    const after = text.slice(start + 1 + typed).replace(/^ /, '');
    return { value: `${text.slice(0, start + 1)}${words} ${after}`, caret: start + words.length + 2 };
  };
  const closed = w.conversation.message.closedRecord;
  return (
    <Writing
      ref={field}
      label={label}
      labelled={labelled}
      value={text}
      onChange={(next) => write({ text: next })}
      onCaret={setCaret}
      onSend={onSend}
      end={end}
      focused={focused}
      onEscape={onEscape}
      offers={
        person
          ? { at: person.start, label: w.conversation.mentions.people, of: matches.map((p) => ({ id: p.id, words: p.name, mark: <FaceOf name={p.name} side={p.id === held.me.personId ? 'you' : 'us'} /> })) }
          : record
            ? { at: record.start, label: w.conversation.mentions.records, of: records.map((r) => ({ id: r.id, words: recordTitle(locale, r, closed), mark: <Stone state="open" /> })) }
            : null
      }
      onPick={(id) => {
        const who = matches.find((p) => p.id === id);
        if (who) return put(person!.start, person!.query.length, who.name);
        const one = records.find((r) => r.id === id)!;
        const title = recordTitle(locale, one, closed);
        write({ text, named: [...named, { title, ref: { type: one.type, id: one.id } }] });
        return put(record!.start, record!.query.length, title);
      }}
      note={
        left < NEARLY ? (
          <Words as="small" tone={left < 0 ? 'lateInk' : 'mute'} style={{ marginTop: 6 }}>
            {w.lettersLeft(left)}
          </Words>
        ) : null
      }
    />
  );
}

/** The files that go with what is being written, each taken out with a press. */
export function Attaching({ files, onOut }: { files: readonly Attached[]; onOut: (file: Attached) => void }) {
  const { c } = useLook();
  const { w } = useTalk();
  return files.length ? (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
      {files.map((file) => (
        <View key={file.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', maxWidth: '100%', paddingStart: 14, borderRadius: corners.field, backgroundColor: c.quiet }}>
          <Words as="note" weight="500" record={1} style={{ flexShrink: 1 }}>
            {file.name}
          </Words>
          <Round icon={XIcon} size={13} label={interpolate(w.conversation.files.takeOut, { name: isolate(file.name) })} onPress={() => onOut(file)} />
        </View>
      ))}
    </View>
  ) : null;
}

/** Attaching: picks a file, sends it up, and says why where that didn't work. */
export function useAttaching(written: Written, write: (next: Partial<Written>) => void) {
  const { w, projectId, held } = useTalk();
  const tell = useTell();
  const client = useTRPCClient();
  const [sending, setSending] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const now = useRef(written.files);
  useEffect(() => {
    now.current = written.files;
  }, [written.files]);
  const f = w.conversation.files;
  const attach = async () => {
    setWhy(null);
    if (now.current.length >= CONVERSATION_LIMITS.files) return setWhy(w.conversation.refusals.tooManyFiles);
    const picked = await pickDocument(['*/*']);
    if (!picked) return;
    const name = isolate(picked.name);
    setSending(name);
    tell(interpolate(f.uploading, { name }));
    // The files of one message lie in one channel: the first says which, where the team hasn't written in it yet.
    const sent = await upload(projectId, held.channel.id ?? now.current[0]?.channelId ?? null, picked);
    setSending(null);
    if (sent.ok) {
      write({ files: [...now.current, sent.file] });
      tell(interpolate(f.attached, { name }));
    } else {
      tell('');
      setWhy(interpolate({ tooLarge: f.tooLarge, empty: f.empty, failed: f.failed }[sent.why], { name }));
    }
  };
  const out = (file: Attached) => {
    write({ files: now.current.filter((one) => one.id !== file.id) });
    // Nobody else ever saw it. If the server can't be told now, it sweeps what was never sent.
    client.conversation.dropFile.mutate({ fileId: file.id }).catch(() => undefined);
  };
  return { attach, out, sending: sending && interpolate(f.uploading, { name: sending }), why, clear: () => setWhy(null) };
}

/** Where a message is written: its words, its files, and whom it answers. */
export function Write({ to }: { to: Answering }) {
  const { c, locale, scale } = useLook();
  const { w, projectId, acts, answer } = useTalk();
  const client = useTRPCClient();
  const field = useRef<{ focus: () => void }>(null);
  const place = `${projectId} ${to ? `${to.how} ${to.said.id}` : 'message'}`;
  const { written, write, clear } = useWritten(place);
  const attaching = useAttaching(written, write);
  const [saving, setSaving] = useState(false);
  // Why it couldn't be saved, said where it was written only.
  const [refused, setRefused] = useState<{ at: string; error?: unknown; why?: string } | null>(null);
  const editing = to?.how === 'edit' ? to.said : null;
  const b = w.conversation.box;
  const closed = w.conversation.message.closedRecord;

  // Its own words come back into the field to be changed, once: what was typed over them since stays.
  const begun = useRef<string | null>(null);
  useEffect(() => {
    if (begun.current === place) return;
    begun.current = place;
    if (to) field.current?.focus();
    if (!editing || some(written)) return;
    const titles = editing.records.map((r, i) => ({ title: recordTitle(locale, r, closed), ref: r.open ? { type: r.type, id: r.id } : { keep: i } }));
    write(toField(editing.words ?? '', titles));
  });

  const sent = useMemo(() => toSend(written.text, written.named), [written.text, written.named]);
  const long = wordsLength(cleanWords(sent.words)) > CONVERSATION_LIMITS.words;
  const ready = (sent.words !== '' || written.files.length > 0 || (editing?.files.length ?? 0) > 0) && !attaching.sending && !long && !saving;
  const done = () => {
    clear();
    if (to) answer(null);
    field.current?.focus();
  };
  const go = async () => {
    if (!ready) return;
    if (!editing) {
      const now = written;
      done();
      return acts.send(now, to?.said.id ?? null);
    }
    setSaving(true);
    setRefused(null);
    try {
      await client.conversation.edit.mutate({ messageId: editing.id, ...sent });
      done();
      await acts.fresh();
    } catch (error) {
      setRefused({ at: place, ...acts.refusal(error) });
    } finally {
      setSaving(false);
    }
  };
  const leave = () => {
    if (!to) return false;
    if (editing) clear();
    answer(null);
    return true;
  };
  return (
    <View style={{ gap: 6 }}>
      {to ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Words as="note" tone="mute" record={1} style={{ flexShrink: 1 }}>
            {editing ? w.changing : `${w.replyingTo(to.said.said ? to.said.saidBy : to.said.author)}: ${lineOf(locale, to.said, closed)}`}
          </Words>
          <Acts>
            <Act small onPress={leave}>
              {editing ? w.leaveIt : w.noReply}
            </Act>
          </Acts>
        </View>
      ) : null}
      {refused?.at === place ? <NotSaved error={refused.error} why={refused.why} /> : attaching.why ? <NotSaved why={attaching.why} /> : null}
      <Attaching files={written.files} onOut={attaching.out} />
      {attaching.sending ? (
        <Words as="small" tone="mute">
          {attaching.sending}
        </Words>
      ) : null}
      <Wording
        field={field}
        label={to?.how === 'reply' ? b.replyPlaceholder : b.placeholder}
        written={written}
        write={write}
        onSend={() => void go()}
        onEscape={leave}
        end={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {editing ? null : (
              <Target to={{ onPress: () => void attaching.attach() }} off={!!attaching.sending} aria-label={b.attach} style={({ hovered }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field - 4, backgroundColor: hovered ? c.hover : undefined })}>
                <Icon icon={PaperclipIcon} size={18} color={c.ink} />
              </Target>
            )}
            <Target to={{ onPress: () => void go() }} off={!ready} aria-label={editing ? w.conversation.actions.saveEdit : b.send} style={{ width: 44 * Math.min(scale, 1.2), height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field - 4, backgroundColor: ready ? c.ink : c.fill }}>
              <Icon icon={ArrowUpIcon} weight="bold" size={18} color={ready ? c.paper : c.mute} />
            </Target>
          </View>
        }
      />
    </View>
  );
}
