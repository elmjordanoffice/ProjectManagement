/**
 * Every keyboard shortcut on one sheet (UX-34), opened with "?", from search or from
 * Settings. Grouped as people meet them: everywhere, on the Project plan, and in lists. The
 * keys are those of this keyboard (⌘ on a Mac, Ctrl elsewhere), and the outline arrows follow the
 * reading direction, as the plan itself does. Editing keys are listed only for those who may edit.
 */
import { Fragment } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { usePlan, useSeesPlan } from '../plan/data';
import { outlineKeys } from '../schedule/keys';
import { useTheme } from '../theme/ThemeProvider';
import { Kbd, Sheet, Text, isMac, keyText, shortcutText } from '../ui';
import { useGuest } from './useFrameFacts';

interface Row {
  label: string;
  /** Each a combination this keyboard uses, any one of which works. */
  keys: string[];
}

export function ShortcutsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const sees = useSeesPlan();
  const guest = useGuest();
  const plan = usePlan();
  const s = t.m.find.shortcuts;
  const edit = sees && !!plan.data?.canEdit;
  const outline = outlineKeys(t.isRTL);
  const k = (aria: string) => shortcutText(aria);
  const click = (modifier: string) => `${keyText(modifier)}+${s.click}`;

  const everywhere: Row[] = [
    { label: s.search, keys: [k('Control+K Meta+K')] },
    // A client's or a vendor's representative has no Deputy in the frame, and only a desktop's sidebar folds.
    ...(guest ? [] : [{ label: s.deputy, keys: [k('Control+J Meta+J')] }]),
    ...(t.layout !== 'desktop' ? [] : [{ label: s.sidebar, keys: [k('Control+\\ Meta+\\')] }]),
    { label: s.help, keys: ['?'] },
    { label: s.close, keys: [keyText('Escape')] },
  ];
  const planRows: Row[] = [
    { label: s.rows, keys: [keyText('ArrowUp'), keyText('ArrowDown')] },
    { label: s.open, keys: ['Enter'] },
    ...(edit
      ? [
          { label: t.m.plan.addTask, keys: ['Insert'] },
          { label: t.m.plan.indent, keys: [keyText(`Alt+Shift+${outline.indent}`)] },
          { label: t.m.plan.outdent, keys: [keyText(`Alt+Shift+${outline.outdent}`)] },
          { label: t.m.plan.moveUp, keys: [keyText('Alt+Shift+ArrowUp')] },
          { label: t.m.plan.moveDown, keys: [keyText('Alt+Shift+ArrowDown')] },
          { label: s.extend, keys: [keyText('Shift+ArrowDown'), keyText('Shift+ArrowUp')] },
          { label: s.all, keys: [k('Control+A Meta+A')] },
          { label: t.m.plan.undo, keys: [k('Control+Z Meta+Z')] },
          // Ctrl+Y redoes as well, as in Office; a Mac has no such key.
          { label: t.m.plan.redo, keys: isMac ? [k('Meta+Shift+Z')] : [k('Control+Shift+Z'), k('Control+Y')] },
          { label: s.remove, keys: ['Delete'] },
        ]
      : []),
    { label: s.clear, keys: [keyText('Escape')] },
  ];
  const lists: Row[] = [
    { label: s.items, keys: [keyText('ArrowUp'), keyText('ArrowDown')] },
    { label: s.first, keys: ['Home', 'End'] },
    { label: s.choose, keys: ['Enter'] },
    ...(edit ? [{ label: s.range, keys: [click('Shift')] }, { label: s.toggle, keys: [click(isMac ? 'Meta' : 'Control')] }] : []),
  ];
  const tables: Row[] = [
    { label: s.rows, keys: [keyText('ArrowUp'), keyText('ArrowDown')] },
    { label: s.along, keys: [keyText('ArrowRight'), keyText('ArrowLeft')] },
    { label: s.openRow, keys: ['Enter'] },
    ...(edit
      ? [
          { label: s.rename, keys: ['F2'] },
          { label: s.chooseRow, keys: [keyText('Space')] },
          { label: s.extend, keys: [keyText('Shift+ArrowDown'), keyText('Shift+ArrowUp')] },
          { label: s.all, keys: [k('Control+A Meta+A')] },
        ]
      : []),
    { label: s.clear, keys: [keyText('Escape')] },
  ];
  const groups = [
    { title: s.everywhere, rows: everywhere },
    ...(sees ? [{ title: s.plan, rows: planRows }] : []),
    ...(guest ? [] : [{ title: s.tables, rows: tables }]),
    { title: s.lists, rows: lists },
  ];

  // The list is text alone and can run past the window, so its body takes focus to be scrolled from the keyboard.
  return (
    <Sheet open={open} onClose={onClose} title={s.title} description={s.intro} width={560} bodyFocusable>
      <View style={{ gap: space[5] }}>
        {groups.map((g) => (
          <View key={g.title} style={{ gap: space[2] }}>
            <Text variant="headline" level={3}>
              {g.title}
            </Text>
            <View role="list" aria-label={g.title} style={{ borderRadius: radius.m, backgroundColor: t.c.surface, paddingHorizontal: space[3] }}>
              {g.rows.map((row, i) => (
                <View
                  key={row.label}
                  role="listitem"
                  aria-label={`${row.label}: ${row.keys.join(` ${s.or} `)}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[3],
                    minHeight: 44,
                    paddingVertical: space[1],
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: t.c.line,
                  }}
                >
                  <Text variant="body" style={{ flex: 1 }}>
                    {row.label}
                  </Text>
                  {/* Keys read left to right in both languages, as they are printed. */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], direction: 'ltr' }}>
                    {row.keys.map((combo, j) => (
                      <Fragment key={combo}>
                        {j > 0 ? (
                          <Text variant="caption" tone="muted" aria-hidden>
                            {s.or}
                          </Text>
                        ) : null}
                        <Kbd>{combo}</Kbd>
                      </Fragment>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Sheet>
  );
}
