/** Items typed one after another: Enter keeps one and the next can be typed at once. Several lines pasted become as many items, once that is confirmed. */
import { useState } from 'react';
import { View } from 'react-native';
import type { ItemKind } from '@almodeer/domain';
import type { SprintPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { useLook } from '../kit/look';
import { Act, Acts, Answers, Field, NotSaved, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { isWeb } from '../ui/web';
import { sprintsErrorText, useRefreshSprints, type BacklogPage } from './data';
import { homeOf } from './Panels';
import type { TypedLines } from './useTypedLines';
import { linesOf } from './words';

type Kind = Exclude<ItemKind, 'epic'>;

/** The most that come in at one go. */
const MOST = 50;
/** How many of them are shown before they are. */
const SHOWN = 6;

type Taking = Pick<BacklogPage, 'can' | 'approach' | 'phases'>;

const useAdd = (page: Taking, projectId: string) => {
  const client = useTRPCClient();
  return (name: string, kind: Kind) => client.backlog.add.mutate({ projectId, kind, name, parentId: homeOf(page), criteria: [] });
};

/** Adds one that was typed, says so, and reads the backlog again. */
export function useAddItem(page: Taking, w: SprintPageWords, projectId: string) {
  const add = useAdd(page, projectId);
  const refresh = useRefreshSprints();
  const say = useSaid();
  return async (name: string, kind: string | null) => {
    await add(name, kind as Kind);
    say.success(w.named(w.backlog.added, name));
    await refresh();
  };
}

export function TypedItems({ typed, page, w, projectId, onClose, onWhole }: { /** What was typed and is on its way or was refused: it outlives the field. */ typed: TypedLines; page: Taking; w: SprintPageWords; projectId: string; onClose: () => void; onWhole: (name: string) => void }) {
  const { m, layout } = useLook();
  const add = useAdd(page, projectId);
  const refresh = useRefreshSprints();
  const say = useSaid();
  const { typing, addedAll } = w.backlog;
  const kinds = page.can.add;
  /** What is typed for the next one, and lines that were pasted and wait to be confirmed. */
  const form = useForm('typedLine', 'backlog next', { kind: kinds[0]!, name: '', lines: null as string[] | null }, { holds: ({ name, lines }) => name.trim() !== '' || lines !== null, brings: (was) => (kinds.includes(was.kind) ? was : { ...was, kind: kinds[0]! }) });
  const { kind, name, lines } = form.written;
  const [why, setWhy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const put = () => {
    const next = name.trim();
    if (!next) return;
    form.set({ name: '' });
    typed.put(next, kind);
  };
  const putAll = async (of: readonly string[]) => {
    setBusy(true);
    setWhy(null);
    // The last goes in first where each goes to the head, so that they stand in the order they were written.
    const left = page.can.order ? [...of].reverse() : [...of];
    try {
      while (left.length) {
        await add(left[0]!, kind);
        left.shift();
      }
      form.set({ lines: null });
      say.success(w.count(addedAll, of.length));
    } catch (error) {
      setWhy(sprintsErrorText({ m }, error));
      form.set({ lines: page.can.order ? left.reverse() : left });
    }
    setBusy(false);
    await refresh();
  };
  // Heard before the field, which would let the keyboard go with Enter, keep Escape to itself and put pasted lines into one.
  const keys = (e: { key: string; target: EventTarget; nativeEvent: { isComposing: boolean }; preventDefault: () => void; stopPropagation: () => void }) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing && (e.target as HTMLElement).tagName === 'INPUT') put();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const paste = (e: { clipboardData: DataTransfer; preventDefault: () => void; stopPropagation: () => void }) => {
    const several = linesOf(e.clipboardData.getData('text'));
    if (several.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    form.set({ lines: several });
  };
  const small = layout !== 'phone';
  const taken = lines?.slice(0, MOST) ?? [];
  return (
    <View {...(isWeb ? ({ onKeyDownCapture: keys, onPasteCapture: paste } as object) : null)} style={{ gap: 10, paddingVertical: 14, maxWidth: 640 }}>
      <Brought of={form} />
      {kinds.length > 1 ? <Answers snug label={w.add.kind} answers={kinds.map((id) => ({ id, words: w.kinds[id] }))} chosen={kind} onAnswer={(next) => form.set({ kind: next })} /> : null}
      {lines ? (
        <View style={{ gap: 6 }}>
          <View role="status">
            <Words weight="600">{w.count(typing.pasted, lines.length)}</Words>
          </View>
          <View role="list">
            {taken.slice(0, SHOWN).map((line, i) => (
              <View key={i} role="listitem">
                <Words as="note" record="whole">
                  {line}
                </Words>
              </View>
            ))}
          </View>
          {taken.length > SHOWN ? (
            <Words as="note" tone="mute">
              {w.count(typing.others, taken.length - SHOWN)}
            </Words>
          ) : null}
          {lines.length > MOST ? (
            <Words as="note" weight="600">
              {w.fill(typing.most, { count: w.n(MOST) })}
            </Words>
          ) : null}
        </View>
      ) : (
        <Field label={kind === 'bug' ? typing.bug : typing.name} value={name} onChange={(v) => form.set({ name: v.slice(0, 300) })} onSubmit={put} help={typing.help} focused />
      )}
      {why ? <NotSaved why={why} /> : null}
      {lines ? (
        <Acts>
          <Second waiting={busy} onPress={() => void putAll(taken)}>
            {w.count(typing.several, taken.length)}
          </Second>
          <Act small={small} onPress={() => form.set({ lines: null })}>
            {typing.leave}
          </Act>
        </Acts>
      ) : (
        <Acts>
          <Act small={small} onPress={put}>
            {typing.put}
          </Act>
          <Act small={small} onPress={() => onWhole(name.trim())}>
            {typing.whole}
          </Act>
          <Act small={small} onPress={onClose}>
            {m.common.done}
          </Act>
        </Acts>
      )}
    </View>
  );
}
