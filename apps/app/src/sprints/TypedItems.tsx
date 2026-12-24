/** Items typed one after another: Enter keeps one and the next can be typed at once. Several lines pasted become as many items, once that is confirmed. */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { ItemKind } from '@almodeer/domain';
import type { SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Act, Acts, Answers, Field, NotSaved, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { isWeb } from '../ui/web';
import { sprintsErrorText, useRefreshSprints, type BacklogPage } from './data';
import { homeOf } from './Panels';
import { linesOf } from './words';

type Kind = Exclude<ItemKind, 'epic'>;

/** The most that come in at one go. */
const MOST = 50;
/** How many of them are shown before they are. */
const SHOWN = 6;

export function TypedItems({ page, w, projectId, onClose, onWhole }: { page: Pick<BacklogPage, 'can' | 'approach' | 'phases'>; w: SprintPageWords; projectId: string; onClose: () => void; onWhole: (name: string) => void }) {
  const { m, layout } = useLook();
  const client = useTRPCClient();
  const refresh = useRefreshSprints();
  const say = useSaid();
  const { typing, added, addedAll } = w.backlog;
  const kinds = page.can.add;
  const [kind, setKind] = useState<Kind>(kinds[0]!);
  const [name, setName] = useState('');
  const [lines, setLines] = useState<string[] | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The next name can be typed while the last one is on its way; one that is refused comes back to the field.
  const turn = useRef(Promise.resolve());
  const add = (each: string, as: Kind) => client.backlog.add.mutate({ projectId, kind: as, name: each, parentId: homeOf(page), criteria: [] });
  const put = () => {
    const next = name.trim();
    if (!next) return;
    setName('');
    setWhy(null);
    turn.current = turn.current.then(async () => {
      try {
        await add(next, kind);
        say.success(w.named(added, next));
        await refresh();
      } catch (error) {
        setWhy(sprintsErrorText({ m }, error));
        setName((now) => now || next);
      }
    });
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
      setLines(null);
      say.success(w.count(addedAll, of.length));
    } catch (error) {
      setWhy(sprintsErrorText({ m }, error));
      setLines(page.can.order ? left.reverse() : left);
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
    setLines(several);
  };
  const small = layout !== 'phone';
  const taken = lines?.slice(0, MOST) ?? [];
  return (
    <View {...(isWeb ? ({ onKeyDownCapture: keys, onPasteCapture: paste } as object) : null)} style={{ gap: 10, paddingVertical: 14, maxWidth: 640 }}>
      {kinds.length > 1 ? <Answers snug label={w.add.kind} answers={kinds.map((id) => ({ id, words: w.kinds[id] }))} chosen={kind} onAnswer={setKind} /> : null}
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
        <Field label={kind === 'bug' ? typing.bug : typing.name} value={name} onChange={(v) => setName(v.slice(0, 300))} onSubmit={put} help={typing.help} focused />
      )}
      {why ? <NotSaved why={why} /> : null}
      {lines ? (
        <Acts>
          <Second waiting={busy} onPress={() => void putAll(taken)}>
            {w.count(typing.several, taken.length)}
          </Second>
          <Act small={small} onPress={() => setLines(null)}>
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
