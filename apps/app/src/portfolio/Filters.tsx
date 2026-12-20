/**
 * The portfolio's filters (docs/closure-and-portfolio.md section 6.2): stage, status, client and how
 * the work runs, each offering only what the organisation's projects hold (a status, what those the
 * other filters keep hold). None by person (E129). The
 * filters live in the page's address. On a tablet and a desktop they are a row of menus; on a phone,
 * a sheet opened from the navigation bar (docs/redesign.md section 4, rule 3), with what they keep said
 * under the views and a way to clear them.
 */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { PROJECT_STATUSES, type ApproachChoice, type ProjectStatus, type Stage } from '@almodeer/domain';
import { approachName, filteredLine } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Icon, MenuItem, MenuSection, Popover, Press, RadioGroup, Sheet, Text, useBarActions, type PressRef } from '../ui';
import { CaretDownIcon, FunnelIcon, XIcon } from '../ui/icons';
import { FILTER_KEYS, type PortfolioFilters, type PortfolioList } from './data';

type Key = (typeof FILTER_KEYS)[number];
type Option = { value: string | null; label: string };

export function Filters({ filters, options, shown, total }: { filters: PortfolioFilters; options: PortfolioList['options']; shown: number; total: number }) {
  const t = useTheme();
  const router = useRouter();
  const f = t.m.portfolio.filters;
  const [open, setOpen] = useState<Key | null>(null);
  const [sheet, setSheet] = useState(false);
  const refs = { stage: useRef<PressRef>(null), status: useRef<PressRef>(null), client: useRef<PressRef>(null), approach: useRef<PressRef>(null) };
  const set = (key: Key, value: string | null) => router.setParams({ [key]: value ?? undefined });
  const clear = () => router.setParams({ stage: undefined, status: undefined, client: undefined, approach: undefined });
  const count = FILTER_KEYS.filter((k) => filters[k] !== undefined).length;
  const any: Option = { value: null, label: f.all };
  const menus: Record<Key, { title: string; options: Option[]; label: (v: string) => string }> = {
    stage: { title: f.stage, options: [any, ...options.stages.map((s) => ({ value: s, label: t.m.stages[s as Stage] }))], label: (v) => t.m.stages[v as Stage] },
    status: {
      title: f.status,
      // Only the statuses the projects hold, and the one chosen, so no choice shows nothing.
      options: [
        any,
        ...[...PROJECT_STATUSES, 'none' as const]
          .filter((s) => options.statuses.includes(s) || filters.status === s)
          .map((s: ProjectStatus | 'none') => ({ value: s, label: s === 'none' ? f.noStatus : t.m.reporting.status.words[s] })),
      ],
      label: (v) => (v === 'none' ? f.noStatus : t.m.reporting.status.words[v as (typeof PROJECT_STATUSES)[number]]),
    },
    client: { title: f.client, options: [any, ...options.clients.map((c) => ({ value: c, label: c }))], label: (v) => v },
    approach: { title: f.approach, options: [any, ...options.approaches.map((a) => ({ value: a, label: approachName(t.locale, a as ApproachChoice) }))], label: (v) => approachName(t.locale, v as ApproachChoice) },
  };
  const inBar = useBarActions(t.layout === 'phone' ? [{ key: 'filters', label: f.label, icon: FunnelIcon, onPress: () => setSheet(true) }] : null);
  // With none shown, the page's own card says so and offers "Clear the filters"; the line and its button would say it twice.
  const clearable = count > 0 && shown > 0;
  const showing = clearable ? (
    <Text variant="footnote" tone="muted" role="status" aria-live="polite" tabular style={{ flexShrink: 1 }}>
      {filteredLine(t.locale, shown, total)}
    </Text>
  ) : null;
  if (inBar) {
    return (
      <>
        {clearable ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <View style={{ flex: 1 }}>{showing}</View>
            <Button label={f.clear} variant="quiet" icon={XIcon} onPress={clear} />
          </View>
        ) : null}
        <Sheet open={sheet} onClose={() => setSheet(false)} title={f.label} footer={<Button label={t.m.common.done} variant="primary" block onPress={() => setSheet(false)} />}>
          <View style={{ gap: space[5] }}>
            {FILTER_KEYS.map((key) => (
              <RadioGroup
                key={key}
                label={menus[key].title}
                value={filters[key] ?? 'all'}
                options={menus[key].options.map((o) => ({ value: o.value ?? 'all', label: o.label }))}
                onChange={(v) => set(key, v === 'all' ? null : v)}
              />
            ))}
          </View>
        </Sheet>
      </>
    );
  }
  return (
    <View style={{ gap: space[2] }}>
      <View role="group" aria-label={f.label} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1] }}>
        <Icon icon={FunnelIcon} size={16} color={t.c.inkMuted} />
        {FILTER_KEYS.map((key) => {
          const value = filters[key];
          const label = value !== undefined ? `${menus[key].title}: ${menus[key].label(value)}` : menus[key].title;
          const active = value !== undefined;
          const ink = active ? t.c.onButton : t.c.ink;
          return (
            <Press
              key={key}
              ref={refs[key]}
              role="button"
              aria-label={label}
              aria-haspopup="menu"
              aria-expanded={open === key}
              onPress={() => setOpen(key)}
              style={({ hovered }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                minHeight: t.touch ? 44 : 32,
                paddingHorizontal: space[3],
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: active ? t.c.button : t.c.line,
                backgroundColor: active ? t.c.button : hovered ? t.c.fill : 'transparent',
              })}
            >
              <Text variant="footnote" weight={active ? '600' : '500'} style={{ color: ink }} numberOfLines={1}>
                {label}
              </Text>
              <Icon icon={CaretDownIcon} size={12} color={ink} />
            </Press>
          );
        })}
        {clearable ? <Button label={f.clear} variant="quiet" size="small" icon={XIcon} onPress={clear} /> : null}
      </View>
      {showing}
      {FILTER_KEYS.map((key) => (
        <Popover key={key} open={open === key} onClose={() => setOpen(null)} anchor={refs[key]} label={menus[key].title} width={260}>
          <View role="menu" aria-label={menus[key].title}>
            <MenuSection title={menus[key].title}>
              {menus[key].options.map((o) => (
                <MenuItem
                  key={o.value ?? 'all'}
                  label={o.label}
                  checked={(filters[key] ?? null) === o.value}
                  onPress={() => {
                    setOpen(null);
                    set(key, o.value);
                  }}
                />
              ))}
            </MenuSection>
          </View>
        </Popover>
      ))}
    </View>
  );
}
