/**
 * Every keyboard shortcut in one panel (UX-34), opened with "?", from search or from
 * Settings. Grouped as people meet them: everywhere, on the Project plan, and in lists. The
 * keys are those of this keyboard (⌘ on a Mac, Ctrl elsewhere), and the outline arrows follow the
 * reading direction, as the plan itself does. Editing keys are listed only for those who may edit.
 */
import { View } from 'react-native';
import { KeyRows, Panel, useLook, Words, type KeyRow } from '../kit';
import { usePlan, useSeesPlan } from '../plan/data';
import { outlineKeys } from '../schedule/keys';
import { useSession } from '../state/session';
import { isMac, keyText, shortcutText } from '../ui/keys';
import { useGuest } from './useFrameFacts';

export function ShortcutsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { layout, m, rtl } = useLook();
  const alone = useSession().me.user.oneKeyShortcuts;
  const sees = useSeesPlan();
  const guest = useGuest();
  const plan = usePlan();
  const s = m.find.shortcuts;
  const edit = sees && !!plan.data?.canEdit;
  const outline = outlineKeys(rtl);
  const k = (aria: string) => shortcutText(aria);
  const click = (modifier: string) => `${keyText(modifier)}+${s.click}`;

  const everywhere: KeyRow[] = [
    { words: s.search, keys: [k('Control+K Meta+K')] },
    // A client's or a vendor's representative has no Deputy in the frame, and only a desktop's sidebar folds.
    ...(guest ? [] : [{ words: s.deputy, keys: [k('Control+J Meta+J')] }]),
    ...(layout !== 'desktop' ? [] : [{ words: s.sidebar, keys: [k('Control+\\ Meta+\\')] }]),
    { words: s.help, keys: alone ? ['?'] : [], note: alone ? m.keys.alone : m.keys.off },
    { words: s.close, keys: [keyText('Escape')] },
  ];
  const planRows: KeyRow[] = [
    { words: s.rows, keys: [keyText('ArrowUp'), keyText('ArrowDown')] },
    { words: s.open, keys: ['Enter'] },
    ...(edit
      ? [
          { words: m.plan.addTask, keys: ['Insert'] },
          { words: m.plan.indent, keys: [keyText(`Alt+Shift+${outline.indent}`)] },
          { words: m.plan.outdent, keys: [keyText(`Alt+Shift+${outline.outdent}`)] },
          { words: m.plan.moveUp, keys: [keyText('Alt+Shift+ArrowUp')] },
          { words: m.plan.moveDown, keys: [keyText('Alt+Shift+ArrowDown')] },
          { words: s.extend, keys: [keyText('Shift+ArrowDown'), keyText('Shift+ArrowUp')] },
          { words: s.all, keys: [k('Control+A Meta+A')] },
          // Without the switch they stay where the keyboard stands on a row, which nothing sets off by accident.
          { words: m.feel.keysStart, keys: ['[', ']'], note: alone ? undefined : m.keys.onRow },
          { words: m.feel.keysEnd, keys: [keyText('Shift+['), keyText('Shift+]')], note: alone ? undefined : m.keys.onRow },
          { words: m.plan.undo, keys: [k('Control+Z Meta+Z')] },
          // Ctrl+Y redoes as well, as in Office; a Mac has no such key.
          { words: m.plan.redo, keys: isMac ? [k('Meta+Shift+Z')] : [k('Control+Shift+Z'), k('Control+Y')] },
          { words: s.remove, keys: ['Delete'] },
        ]
      : []),
    { words: s.clear, keys: [keyText('Escape')] },
  ];
  const lists: KeyRow[] = [
    { words: s.items, keys: [keyText('ArrowUp'), keyText('ArrowDown')] },
    { words: s.first, keys: ['Home', 'End'] },
    { words: s.choose, keys: ['Enter'] },
    ...(edit ? [{ words: s.range, keys: [click('Shift')] }, { words: s.toggle, keys: [click(isMac ? 'Meta' : 'Control')] }] : []),
  ];
  const tables: KeyRow[] = [
    { words: s.rows, keys: [keyText('ArrowUp'), keyText('ArrowDown')] },
    { words: s.along, keys: [keyText('ArrowLeft'), keyText('ArrowRight')] },
    { words: s.openRow, keys: ['Enter'] },
    ...(edit
      ? [
          { words: s.rename, keys: ['F2'] },
          { words: s.chooseRow, keys: [keyText('Space')] },
          { words: s.extend, keys: [keyText('Shift+ArrowDown'), keyText('Shift+ArrowUp')] },
          { words: s.all, keys: [k('Control+A Meta+A')] },
        ]
      : []),
    { words: s.clear, keys: [keyText('Escape')] },
  ];
  const groups = [
    { title: s.everywhere, rows: everywhere },
    ...(sees ? [{ title: s.plan, rows: planRows }] : []),
    ...(guest ? [] : [{ title: s.tables, rows: tables }]),
    { title: s.lists, rows: lists },
  ];

  return (
    <Panel open={open} onClose={onClose} title={s.title} sub={s.intro}>
      <View style={{ gap: 26, marginTop: 12 }}>
        {groups.map(({ title, rows }) => (
          <View key={title}>
            <Words as="note" weight="600" heading={3}>
              {title}
            </Words>
            <KeyRows label={title} rows={rows} />
          </View>
        ))}
      </View>
    </Panel>
  );
}
