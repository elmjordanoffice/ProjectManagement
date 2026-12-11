/**
 * Reports on the managers' Today, under "Prepared for you" (docs/reports-and-sponsor.md section
 * 12.9): each report the schedule prepared that waits for approval, late ones marked, and each
 * schedule whose confirming manager has left the project, which the sweep skips until a manager
 * confirms it again.
 */
import { View } from 'react-native';
import { audienceName, formatDate, interpolate, reportKindName } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { Notice } from '../plans/Bits';
import { useTheme } from '../theme/ThemeProvider';
import { Card, ListRow, Status } from '../ui';
import { useReportsList } from './data';

const day = (locale: 'en' | 'ar', iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

export function PreparedReports() {
  const t = useTheme();
  const w = t.m.reports.page;
  const drafts = useReportsList('drafts');
  if (!drafts.data || drafts.data.view !== 'manager') return null;
  const prepared = drafts.data.reports.filter((r) => r.occursOn !== null && r.status === 'draft');
  const skipped = drafts.data.rules.filter((r) => r.skipped);
  if (prepared.length === 0 && skipped.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      {prepared.length > 0 ? (
        <Card padding={space[2]}>
          <View role="list" aria-label={w.title}>
            {prepared.map((r) => (
              <View key={r.id} role="listitem">
                <ListRow
                  title={r.title}
                  subtitle={[interpolate(w.prepared, { date: day(t.locale, r.occursOn!) }), r.party ?? audienceName(t.locale, r.audience), reportKindName(t.locale, r.kind)].join(' · ')}
                  trailing={r.late ? <Status tone="red" label={w.late} /> : <Status tone="grey" label={w.statuses.draft} />}
                  href={`/report/reports/${r.id}`}
                />
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      {skipped.map((r) => (
        <Notice key={r.id} tone="warning">
          {`${r.label}: ${w.ruleSkipped}`}
        </Notice>
      ))}
    </View>
  );
}
