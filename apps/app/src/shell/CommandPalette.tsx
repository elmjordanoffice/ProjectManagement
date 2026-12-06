import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { runsProject } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { familyFor, useTheme } from '../theme/ThemeProvider';
import { Icon, Material, Press, Text, domProps, web, type IconComponent } from '../ui';
import {
  BuildingsIcon,
  FileTextIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  DesktopIcon,
  StackIcon,
  SunIcon,
  TranslateIcon,
  UserPlusIcon,
  UsersThreeIcon,
} from '../ui/icons';
import { navFor } from './nav';

interface Item {
  id: string;
  group: string;
  label: string;
  detail?: string;
  icon: IconComponent;
  lang?: 'en' | 'ar';
  run: () => void;
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setV(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return v;
}

const matches = (q: string, ...texts: (string | null | undefined)[]) =>
  !q || texts.some((s) => s?.toLocaleLowerCase().includes(q.toLocaleLowerCase()));

/**
 * Go anywhere and do anything from the keyboard: sections, other projects and organisations,
 * documents, people, passages and actions. Opens with ⌘K or Ctrl+K and drops from the top centre.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const win = useWindowDimensions();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} {...domProps({ 'aria-label': t.m.palette.label })}>
      <Pressable aria-hidden tabIndex={-1} focusable={false} onPress={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: t.c.scrim }} />
      <View
        style={{
          position: 'absolute',
          top: t.layout === 'phone' ? space[4] : Math.round(win.height * 0.14),
          start: 0,
          end: 0,
          alignItems: 'center',
          paddingHorizontal: space[4],
        }}
      >
        {open ? <PaletteBody onClose={onClose} /> : null}
      </View>
    </Modal>
  );
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const session = useSession();
  const project = session.project;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const q = query.trim();
  const searchTerm = useDebounced(q, 200);

  const documents = useQuery(trpc.projects.documents.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const people = useQuery(trpc.projects.people.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const passages = useQuery(
    trpc.projects.searchPassages.queryOptions(
      { projectId: project?.id ?? '', query: searchTerm },
      { enabled: !!project && searchTerm.length >= 2 },
    ),
  );

  const go = useCallback(
    (href: Href) => () => {
      onClose();
      router.push(href);
    },
    [onClose, router],
  );
  const act = useCallback(
    (fn: () => void) => () => {
      fn();
      onClose();
    },
    [onClose],
  );

  const items = useMemo<Item[]>(() => {
    const m = t.m;
    const list: Item[] = [];
    for (const n of navFor(session.projectRole)) {
      if (matches(q, n.label(m))) list.push({ id: `nav-${n.key}`, group: m.palette.goTo, label: n.label(m), icon: n.icon, run: go(n.href) });
    }
    const actions: Item[] = [
      t.locale === 'en'
        ? { id: 'lang', group: m.palette.actions, label: m.palette.showArabic, icon: TranslateIcon, run: act(() => t.setLocale('ar')) }
        : { id: 'lang', group: m.palette.actions, label: m.palette.showEnglish, icon: TranslateIcon, run: act(() => t.setLocale('en')) },
      { id: 'light', group: m.palette.actions, label: m.palette.useLight, icon: SunIcon, run: act(() => t.setAppearancePref('light')) },
      { id: 'dark', group: m.palette.actions, label: m.palette.useDark, icon: MoonIcon, run: act(() => t.setAppearancePref('dark')) },
      { id: 'system', group: m.palette.actions, label: m.palette.useSystem, icon: DesktopIcon, run: act(() => t.setAppearancePref('system')) },
    ];
    if (project && (runsProject(project.myRole) || session.orgRole === 'owner' || session.orgRole === 'admin')) {
      actions.push({ id: 'invite', group: m.palette.actions, label: m.team.invite, icon: UserPlusIcon, run: go('/team?invite=1') });
    }
    list.push(...actions.filter((a) => matches(q, a.label)));
    for (const p of session.projects) {
      if (p.id !== project?.id && matches(q, p.name, p.code)) {
        list.push({ id: `project-${p.id}`, group: m.palette.projects, label: p.name, detail: p.code, icon: StackIcon, run: act(() => session.setProject(p.id)) });
      }
    }
    for (const o of session.me.organisations) {
      const name = o.kind === 'personal' ? m.account.personal : o.name;
      if (o.id !== session.org.id && matches(q, name)) {
        list.push({ id: `org-${o.id}`, group: m.palette.organisations, label: name, icon: BuildingsIcon, run: act(() => session.setOrg(o.id)) });
      }
    }
    for (const d of documents.data ?? []) {
      if (matches(q, d.title)) {
        list.push({
          id: `doc-${d.id}`, group: m.palette.documents, label: d.title, detail: m.documentKinds[d.kind], icon: FileTextIcon,
          lang: d.language, run: go(`/documents/${d.id}`),
        });
      }
    }
    if (q) {
      for (const party of people.data?.parties ?? []) {
        for (const p of party.people) {
          if (matches(q, p.name, p.roleTitle, party.name)) {
            list.push({ id: `person-${p.id}`, group: m.palette.people, label: p.name, detail: party.name, icon: UsersThreeIcon, run: go('/team') });
          }
        }
      }
      for (const p of passages.data ?? []) {
        list.push({
          id: `passage-${p.id}`, group: m.palette.passages, label: p.text.length > 120 ? `${p.text.slice(0, 117)}…` : p.text,
          detail: p.clauseRef ? `${p.documentTitle} · ${p.clauseRef}` : p.documentTitle, icon: FileTextIcon,
          run: go(`/documents/${p.documentId}?passage=${p.id}`),
        });
      }
    }
    return list;
  }, [q, t, project, session, documents.data, people.data, passages.data, go, act]);

  useEffect(() => setActive(0), [q]);
  const current = items[Math.min(active, items.length - 1)];
  useEffect(() => {
    if (!current || typeof document === 'undefined') return;
    document.getElementById(`palette-${current.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const body = t.text('body');
  let lastGroup = '';
  return (
    <Material level={4} borderRadius={radius.l} style={{ width: '100%', maxWidth: 640 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], height: 56, borderBottomWidth: 1, borderBottomColor: t.c.line }}>
        <Icon icon={MagnifyingGlassIcon} size={20} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={t.m.palette.placeholder}
          placeholderTextColor={t.c.inkMuted}
          role="combobox"
          aria-label={t.m.palette.label}
          aria-expanded
          {...domProps({ 'aria-controls': 'palette-list', 'aria-activedescendant': current ? `palette-${current.id}` : undefined, 'aria-autocomplete': 'list' })}
          onKeyPress={(e) => {
            const key = e.nativeEvent.key;
            if (key === 'ArrowDown' || key === 'ArrowUp') {
              (e as unknown as { preventDefault: () => void }).preventDefault?.();
              setActive((a) => {
                const n = items.length;
                if (n === 0) return 0;
                return key === 'ArrowDown' ? (a + 1) % n : (a - 1 + n) % n;
              });
            }
          }}
          onSubmitEditing={() => current?.run()}
          style={[
            { flex: 1, fontSize: body.fontSize + 2, lineHeight: body.lineHeight + 2, color: t.c.ink, fontFamily: familyFor(t.locale, '400'), textAlign: t.isRTL ? 'right' : 'left' },
            web({ outlineStyle: 'none' }),
          ]}
        />
      </View>
      <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ padding: 6 }} keyboardShouldPersistTaps="handled">
        <View nativeID="palette-list" {...domProps({ id: 'palette-list', role: 'listbox' })} aria-label={t.m.palette.label}>
          {items.length === 0 ? (
            <Text variant="body" style={{ padding: space[4] }}>
              {t.m.palette.noResults.replace('{query}', q)}
            </Text>
          ) : (
            items.map((item, i) => {
              const header = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              const selected = current?.id === item.id;
              return (
                <View key={item.id}>
                  {header ? (
                    <Text variant="caption" weight="600" style={{ paddingHorizontal: space[3], paddingTop: i === 0 ? space[1] : space[3], paddingBottom: space[1] }} aria-hidden>
                      {header}
                    </Text>
                  ) : null}
                  <Press
                    role="option"
                    aria-selected={selected}
                    {...domProps({ id: `palette-${item.id}` })}
                    tabIndex={-1}
                    onPress={item.run}
                    onHoverIn={() => setActive(i)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space[3],
                      minHeight: 44,
                      paddingHorizontal: space[3],
                      paddingVertical: space[1],
                      borderRadius: radius.l - 6,
                      backgroundColor: selected ? t.c.button : 'transparent',
                    }}
                  >
                    <Icon icon={item.icon} size={18} color={selected ? t.c.onButton : t.c.ink} directional={false} />
                    <View style={{ flex: 1 }}>
                      <Text variant="body" lang={item.lang} autoDirection={!item.lang} numberOfLines={2} style={{ color: selected ? t.c.onButton : t.c.ink }}>
                        {item.label}
                      </Text>
                      {item.detail ? (
                        <Text variant="footnote" numberOfLines={1} autoDirection style={{ color: selected ? t.c.onButton : t.c.ink, opacity: 0.8 }}>
                          {item.detail}
                        </Text>
                      ) : null}
                    </View>
                  </Press>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
      {t.layout !== 'phone' ? (
        <View style={{ paddingHorizontal: space[4], paddingVertical: space[2], borderTopWidth: 1, borderTopColor: t.c.line }}>
          <Text variant="caption" aria-hidden lang={t.locale}>
            {t.m.palette.hint}
          </Text>
        </View>
      ) : null}
    </Material>
  );
}
