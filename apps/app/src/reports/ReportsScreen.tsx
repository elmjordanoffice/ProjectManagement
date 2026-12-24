/** What Report's own page shows of the reports: their list, and their days on a line. The page of reports itself is in src/reports/page. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ar, audienceName, detailLine, en, formatDate, interpolate, isolate, noBreak, pluralise, reportKindName, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Group, GroupRow, ICON_INSET, Icon, ListRow, RowIcon, Status, Text } from '../ui';
import { ArrowRightIcon, NotepadIcon } from '../ui/icons';
import { DateLine } from '../visuals';
import type { ReportListRow } from './data';
import { groupTimelineMarks, type MarkSubject, type TimelineGroup, type timelineMarks } from './figures';
import { OUTGOING_STATUS_TONE } from '../ui/statusColours';

const day = (locale: 'en' | 'ar', iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

/** A report's line under its title: its kind, who it is for and its period, the party's name kept whole and in its own direction. */
function rowLine(t: ReturnType<typeof useTheme>, r: ReportListRow): string {
  const w = t.m.reports;
  const period = r.period && 'from' in r.period ? (r.period.from === r.period.to ? day(t.locale, r.period.to) : interpolate(w.report.period, { from: day(t.locale, r.period.from), to: day(t.locale, r.period.to) })) : '';
  return detailLine(t.locale, [reportKindName(t.locale, r.kind), r.party ? noBreak(r.party) : audienceName(t.locale, r.audience), period]);
}

/**
 * A report's title in the reader's language, as its own page gives it: a title the report was given in
 * the other language, its kind and date or its milestone, is composed again in the reader's; a title a
 * manager wrote stays as written.
 */
function rowTitle(locale: Locale, r: ReportListRow): string {
  const date = r.occursOn ?? r.period.to;
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  const titles = (l: Locale) => (l === 'ar' ? ar : en).reports.titles;
  const kind = (l: Locale) => reportKindName(l, r.kind);
  if (r.title === interpolate(titles(other).dated, { kind: kind(other), date: formatDate(other, date, 'long') })) {
    return interpolate(titles(locale).dated, { kind: kind(locale), date: formatDate(locale, date, 'long') });
  }
  if (r.title === interpolate(titles(other).closure, { kind: kind(other) })) return interpolate(titles(locale).closure, { kind: kind(locale) });
  const named = interpolate(titles(other).milestone, { kind: kind(other), name: '' });
  if (r.kind === 'milestone_closure' && r.title.startsWith(named)) {
    const name = r.title.slice(named.length);
    return interpolate(titles(locale).milestone, { kind: kind(locale), name: locale === 'ar' ? isolate(name) : name });
  }
  return r.title;
}

function ReportRow({ r }: { r: ReportListRow }) {
  const t = useTheme();
  const w = t.m.reports.page;
  const sentLine =
    r.status === 'sent' && r.sentOn
      ? interpolate(w.rowSent, { date: day(t.locale, r.sentOn), recipients: r.recipients.map((x) => x.name).join(t.locale === 'ar' ? '، ' : ', '), name: r.sentBy ?? '' })
      : null;
  const subtitle = [rowLine(t, r), sentLine, r.sharedByLink ? w.sharedByLink : null].filter(Boolean).join(' · ');
  const title = rowTitle(t.locale, r);
  const statusWord = w.statuses[r.status];
  const trailing = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {r.late ? <Status tone="red" label={w.late} /> : null}
      <Status tone={OUTGOING_STATUS_TONE[r.status]} label={statusWord} />
      {/* A phone's row carries its own chevron. */}
      {t.layout === 'phone' ? null : <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />}
    </View>
  );
  if (t.layout === 'phone') {
    return <GroupRow leading={<RowIcon icon={NotepadIcon} />} title={title} subtitle={subtitle} subtitleLines={4} trailing={trailing} description={[r.late ? w.late : null, statusWord].filter(Boolean).join(', ')} href={`/report/reports/${r.id}`} />;
  }
  return (
    <View role="listitem">
      <ListRow leading={<Icon icon={NotepadIcon} size={20} color={t.c.inkMuted} />} title={title} subtitle={subtitle} trailing={trailing} href={`/report/reports/${r.id}`} />
    </View>
  );
}

export function ReportList({ rows, label }: { rows: readonly ReportListRow[]; label: string }) {
  const t = useTheme();
  if (t.layout === 'phone') {
    return (
      <Group label={label} inset={ICON_INSET}>
        {rows.map((r) => (
          <ReportRow key={r.id} r={r} />
        ))}
      </Group>
    );
  }
  return (
    <Card padding={space[2]}>
      <View role="list" aria-label={label}>
        {rows.map((r) => (
          <ReportRow key={r.id} r={r} />
        ))}
      </View>
    </Card>
  );
}

/** What a report on the timeline is, named by its kind and who it is for: "Client progress report · Qamar Health Cluster". */
function subjectWords(t: ReturnType<typeof useTheme>, s: MarkSubject): string {
  const kind = s.kind ? reportKindName(t.locale, s.kind as Parameters<typeof reportKindName>[1]) : null;
  const to = s.party ?? (s.audience ? audienceName(t.locale, s.audience as Parameters<typeof audienceName>[1]) : null);
  return detailLine(t.locale, [kind, to]);
}

/**
 * The reports timeline (docs/design-system.md section 14.4): sent reports as ink dots, those prepared
 * and waiting as rings, scheduled ones as muted rings, a report due and unsent red with "Late". Each
 * mark is named with its report and who it is for; reports of one kind on the same day share one
 * mark, which says how many they are. A report's mark opens it, and a shared one its list. `headed`:
 * false where the page has just said the same sentence above it.
 */
export function ReportsTimeline({ marks, today, title, summary, headed = true }: { marks: ReturnType<typeof timelineMarks>; today: string; title: string; summary: string; headed?: boolean }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.reports;
  const groups = groupTimelineMarks(marks);
  const byId = new Map(groups.map((g) => [g.id, g]));
  const name = (g: TimelineGroup) => (g.marks.length > 1 ? pluralise(t.locale, w.page.timelineMany, g.marks.length) : subjectWords(t, g.marks[0]!.subject));
  return (
    <View style={{ gap: space[3] }}>
      {headed ? (
        <Text variant="headline" level={2}>
          {title}
        </Text>
      ) : null}
      <DateLine
        marks={groups.map((g) => ({
          id: g.id,
          on: g.on,
          filled: g.filled,
          late: g.late,
          short: name(g),
          label: detailLine(t.locale, [g.marks.map((m) => m.label).join(t.locale === 'ar' ? '؛ ' : '; '), day(t.locale, g.on), g.late ? w.page.late : null]),
        }))}
        today={today}
        title={title}
        summary={summary}
        onOpen={(id) => {
          const g = byId.get(id);
          if (!g) return;
          const only = g.marks.length === 1 ? g.marks[0]! : null;
          if (only && only.kind !== 'scheduled') router.push(`/report/reports/${only.id}`);
          else router.push(`/report/reports?view=${g.kind === 'sent' ? 'sent' : g.kind === 'scheduled' ? 'scheduled' : 'drafts'}`);
        }}
      />
    </View>
  );
}
