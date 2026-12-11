/**
 * The custom reports as a page of their own, at /report/reports/custom, where a saved report's page
 * leads back to (docs/reports-and-sponsor.md section 12.11). Report → Reports shows the same view as
 * its Custom view. A role custom reports do not serve is taken to Report's Stages.
 */
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { PAGE_HREF } from '../shell/nav';
import { useTheme } from '../theme/ThemeProvider';
import { PageHeader } from '../ui';
import { CustomReports } from './CustomReports';
import { useReadsCustomReports } from './data';

export default function CustomReportsScreen() {
  const t = useTheme();
  const reads = useReadsCustomReports();
  if (!reads) return <Redirect href={PAGE_HREF.stages} />;
  return (
    <View>
      <PageHeader title={t.m.customReports.title} />
      <CustomReports />
    </View>
  );
}
